import { decryptSecret, encryptSecret } from "./crypto";
import type { ConnectionStore } from "./connections";
import { createSession, resolveSession, hashSessionToken, type SessionStore } from "./sessions";
import {
  exchangeCodeForShortLivedToken,
  exchangeForLongLivedToken,
  fetchProfile,
  InstagramApiError,
  isProfessionalAccount,
  refreshLongLivedToken,
  type FetchFn,
} from "@/lib/instagram/token";
import { scopesFor } from "@/lib/instagram/oauth";

/**
 * Account lifecycle: sign in with Instagram, resolve a session, refresh the token, delete the
 * account. Dependencies are injected so every rule can be tested without a network or a database.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** A token may be refreshed only once it is at least this old. */
export const REFRESH_MIN_AGE_MS = DAY_MS;
/** Refresh when the token expires within this window. */
export const REFRESH_WINDOW_MS = 14 * DAY_MS;

export interface AccountDeps {
  connections: ConnectionStore;
  sessions: SessionStore;
  key: Buffer;
  fetchImpl?: FetchFn;
  now?: () => Date;
}

export interface SignInInput {
  code: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
  includeMessaging: boolean;
}

export type SignInOutcome =
  | {
      ok: true;
      igUserId: string;
      username: string;
      accountType: string;
      session: { token: string; expiresAt: string };
    }
  | { ok: false; reason: "personal_account" | "instagram_error"; message: string };

export async function connectInstagramAccount(input: SignInInput, deps: AccountDeps): Promise<SignInOutcome> {
  const now = deps.now?.() ?? new Date();
  const fetchImpl = deps.fetchImpl ?? fetch;

  let accessToken: string;
  let expiresInSec: number;
  let profile: Awaited<ReturnType<typeof fetchProfile>>;
  try {
    const short = await exchangeCodeForShortLivedToken(
      { clientId: input.clientId, clientSecret: input.clientSecret, redirectUri: input.redirectUri, code: input.code },
      fetchImpl,
    );
    const long = await exchangeForLongLivedToken(
      { clientSecret: input.clientSecret, accessToken: short.accessToken },
      fetchImpl,
    );
    accessToken = long.accessToken;
    expiresInSec = long.expiresInSec;
    profile = await fetchProfile({ accessToken }, fetchImpl);
  } catch (err) {
    if (err instanceof InstagramApiError) return { ok: false, reason: "instagram_error", message: err.message };
    throw err;
  }

  // Personal accounts have no API access. Their token is discarded, not stored.
  if (!isProfessionalAccount(profile.accountType)) {
    return {
      ok: false,
      reason: "personal_account",
      message: "This is a personal Instagram account. Only professional (Business or Creator) accounts can sign in.",
    };
  }

  await deps.connections.upsert({
    igUserId: profile.userId,
    username: profile.username,
    accountType: profile.accountType,
    encryptedToken: encryptSecret(accessToken, deps.key),
    tokenIssuedAt: now.toISOString(),
    tokenExpiresAt: new Date(now.getTime() + expiresInSec * 1000).toISOString(),
    scopes: scopesFor(input.includeMessaging),
  });
  const session = await createSession(deps.sessions, profile.userId, now);
  return {
    ok: true,
    igUserId: profile.userId,
    username: profile.username,
    accountType: profile.accountType,
    session,
  };
}

/** The signed-in account for a session cookie value, or null. */
export async function resolveAccount(
  token: string,
  deps: AccountDeps,
): Promise<{ igUserId: string; username: string; accountType: string } | null> {
  const igUserId = await resolveSession(deps.sessions, token, deps.now?.() ?? new Date());
  if (!igUserId) return null;
  const connection = await deps.connections.get(igUserId);
  if (!connection) return null;
  return { igUserId, username: connection.username, accountType: connection.accountType };
}

/**
 * Returns a usable access token for graph calls, refreshing it when it is eligible. Returns null
 * if the token has expired or cannot be refreshed; the user must then sign in again.
 */
export async function getAccessToken(igUserId: string, deps: AccountDeps): Promise<string | null> {
  const fetchImpl = deps.fetchImpl ?? fetch;
  const nowMs = (deps.now?.() ?? new Date()).getTime();
  const connection = await deps.connections.get(igUserId);
  if (!connection) return null;

  const expiresMs = Date.parse(connection.tokenExpiresAt);
  if (!(expiresMs > nowMs)) return null;

  let token = decryptSecret(connection.encryptedToken, deps.key);
  const issuedMs = Date.parse(connection.tokenIssuedAt);
  const due = nowMs - issuedMs >= REFRESH_MIN_AGE_MS && expiresMs - nowMs <= REFRESH_WINDOW_MS;
  if (!due) return token;

  try {
    const refreshed = await refreshLongLivedToken({ accessToken: token }, fetchImpl);
    token = refreshed.accessToken;
    await deps.connections.upsert({
      ...connection,
      encryptedToken: encryptSecret(token, deps.key),
      tokenIssuedAt: new Date(nowMs).toISOString(),
      tokenExpiresAt: new Date(nowMs + refreshed.expiresInSec * 1000).toISOString(),
    });
    return token;
  } catch (err) {
    if (err instanceof InstagramApiError) return null;
    throw err;
  }
}

/** Removes the connection, its sessions and its encrypted token. */
export async function deleteAccount(igUserId: string, deps: AccountDeps): Promise<void> {
  await deps.sessions.deleteForUser(igUserId);
  await deps.connections.delete(igUserId);
}

export async function signOut(token: string, deps: AccountDeps): Promise<void> {
  await deps.sessions.deleteByHash(hashSessionToken(token));
}

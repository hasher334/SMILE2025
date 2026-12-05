/**
 * Instagram Business Login token lifecycle. SERVER-SIDE ONLY: every function here handles a client
 * secret or an access token. Do not import this module from a client component.
 *
 *   1. authorisation code   -> short-lived token      POST api.instagram.com/oauth/access_token
 *   2. short-lived token    -> long-lived token (60 d) GET  graph.instagram.com/access_token
 *                              (grant_type=ig_exchange_token)
 *   3. long-lived token     -> refreshed token (60 d)  GET  graph.instagram.com/refresh_access_token
 *                              (grant_type=ig_refresh_token). Allowed only when the token is at
 *                              least 24 hours old and has not expired.
 *
 * Steps 2 and 3 were checked against Meta's reference pages via search. Step 1's parameter list is
 * the documented Business Login form, but the build environment could not open that page, so
 * confirm it against the live Business Login reference before launch.
 *
 * Tokens travel in query strings for the Graph endpoints, as Meta's examples do. Never log a URL
 * from this module.
 */

export const INSTAGRAM_TOKEN_URL = "https://api.instagram.com/oauth/access_token";
export const GRAPH_IG_URL = "https://graph.instagram.com";

const TIMEOUT_MS = 10_000;
const DEFAULT_LONG_LIVED_SEC = 60 * 24 * 60 * 60;

export type FetchFn = typeof fetch;

/** An error from Instagram. The message is Meta's short text, never a request parameter. */
export class InstagramApiError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = "InstagramApiError";
    this.status = status;
  }
}

export const PROFESSIONAL_ACCOUNT_TYPES = ["BUSINESS", "MEDIA_CREATOR"] as const;

/** Instagram can append "#_" to an authorisation code. It is not part of the code. */
export function normalizeAuthCode(code: string): string {
  return code.replace(/#_$/, "");
}

type Json = Record<string, unknown>;

async function readJson(res: Response): Promise<Json | null> {
  const text = await res.text();
  try {
    const value: unknown = JSON.parse(text);
    return value !== null && typeof value === "object" ? (value as Json) : null;
  } catch {
    return null;
  }
}

function failure(res: Response, body: Json | null): InstagramApiError {
  const err = body?.error;
  const nested = err !== null && typeof err === "object" ? (err as Json).message : undefined;
  const message =
    typeof body?.error_message === "string"
      ? body.error_message
      : typeof nested === "string"
        ? nested
        : `Instagram responded with status ${res.status}`;
  return new InstagramApiError(res.status, message.slice(0, 200));
}

function asId(value: unknown): string | null {
  if (typeof value === "string" && value.length > 0) return value;
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return null;
}

export interface ShortLivedToken {
  accessToken: string;
  userId: string;
}

export async function exchangeCodeForShortLivedToken(
  params: { clientId: string; clientSecret: string; redirectUri: string; code: string },
  fetchImpl: FetchFn = fetch,
): Promise<ShortLivedToken> {
  const form = new URLSearchParams({
    client_id: params.clientId,
    client_secret: params.clientSecret,
    grant_type: "authorization_code",
    redirect_uri: params.redirectUri,
    code: normalizeAuthCode(params.code),
  });
  const res = await fetchImpl(INSTAGRAM_TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: form,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = await readJson(res);
  if (!res.ok) throw failure(res, body);

  // Accepts both shapes seen in Meta's examples: { access_token, user_id } and { data: [ { ... } ] }.
  const data = body?.data;
  const entry = (Array.isArray(data) ? data[0] : body) as Json | undefined;
  const accessToken = typeof entry?.access_token === "string" ? entry.access_token : null;
  const userId = asId(entry?.user_id);
  if (!accessToken || !userId) {
    throw new InstagramApiError(res.status, "Unexpected token response from Instagram");
  }
  return { accessToken, userId };
}

export interface LongLivedToken {
  accessToken: string;
  expiresInSec: number;
}

async function requestLongLived(url: URL, fetchImpl: FetchFn): Promise<LongLivedToken> {
  const res = await fetchImpl(url, { method: "GET", signal: AbortSignal.timeout(TIMEOUT_MS) });
  const body = await readJson(res);
  if (!res.ok) throw failure(res, body);
  const accessToken = typeof body?.access_token === "string" ? body.access_token : null;
  if (!accessToken) throw new InstagramApiError(res.status, "Unexpected token response from Instagram");
  const expiresInSec =
    typeof body?.expires_in === "number" && body.expires_in > 0 ? body.expires_in : DEFAULT_LONG_LIVED_SEC;
  return { accessToken, expiresInSec };
}

export async function exchangeForLongLivedToken(
  params: { clientSecret: string; accessToken: string },
  fetchImpl: FetchFn = fetch,
): Promise<LongLivedToken> {
  const url = new URL(`${GRAPH_IG_URL}/access_token`);
  url.searchParams.set("grant_type", "ig_exchange_token");
  url.searchParams.set("client_secret", params.clientSecret);
  url.searchParams.set("access_token", params.accessToken);
  return requestLongLived(url, fetchImpl);
}

export async function refreshLongLivedToken(
  params: { accessToken: string },
  fetchImpl: FetchFn = fetch,
): Promise<LongLivedToken> {
  const url = new URL(`${GRAPH_IG_URL}/refresh_access_token`);
  url.searchParams.set("grant_type", "ig_refresh_token");
  url.searchParams.set("access_token", params.accessToken);
  return requestLongLived(url, fetchImpl);
}

export interface IgProfile {
  userId: string;
  username: string;
  /** Upper-cased, e.g. BUSINESS or MEDIA_CREATOR. */
  accountType: string;
}

export async function fetchProfile(
  params: { accessToken: string },
  fetchImpl: FetchFn = fetch,
): Promise<IgProfile> {
  const url = new URL(`${GRAPH_IG_URL}/me`);
  url.searchParams.set("fields", "user_id,username,account_type");
  url.searchParams.set("access_token", params.accessToken);
  const res = await fetchImpl(url, { method: "GET", signal: AbortSignal.timeout(TIMEOUT_MS) });
  const body = await readJson(res);
  if (!res.ok) throw failure(res, body);
  const userId = asId(body?.user_id) ?? asId(body?.id);
  const username = typeof body?.username === "string" ? body.username : null;
  const accountType = typeof body?.account_type === "string" ? body.account_type : null;
  if (!userId || !username || !accountType) {
    throw new InstagramApiError(res.status, "Unexpected profile response from Instagram");
  }
  return { userId, username, accountType: accountType.toUpperCase() };
}

/** Only professional accounts can sign in. Personal accounts have no API access. */
export function isProfessionalAccount(accountType: string): boolean {
  return (PROFESSIONAL_ACCOUNT_TYPES as readonly string[]).includes(accountType.toUpperCase());
}

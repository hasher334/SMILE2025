import { randomBytes } from "node:crypto";

/**
 * Business Login for Instagram: the authorisation URL and the CSRF state cookie.
 * The user signs in on Instagram's own page, so VerifEye never sees the password.
 * Scopes are the minimum needed. instagram_business_manage_messages is requested only for
 * messaging, and it still needs App Review before non-developer users can grant it.
 */

export const INSTAGRAM_AUTHORIZE_URL = "https://www.instagram.com/oauth/authorize";

export const BASE_SCOPES = ["instagram_business_basic"] as const;
export const MESSAGING_SCOPES = ["instagram_business_manage_messages"] as const;

/** httpOnly cookie that carries the state and the requested scope set to the callback. */
export const STATE_COOKIE = "verifeye_ig_state";

export interface AuthorizeOptions {
  clientId: string;
  redirectUri: string;
  state: string;
  includeMessaging: boolean;
}

export function scopesFor(includeMessaging: boolean): string[] {
  return [...BASE_SCOPES, ...(includeMessaging ? MESSAGING_SCOPES : [])];
}

export function buildAuthorizeUrl(opts: AuthorizeOptions): string {
  const url = new URL(INSTAGRAM_AUTHORIZE_URL);
  url.searchParams.set("client_id", opts.clientId);
  url.searchParams.set("redirect_uri", opts.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", scopesFor(opts.includeMessaging).join(","));
  url.searchParams.set("state", opts.state);
  return url.toString();
}

export function newOauthState(): string {
  return randomBytes(24).toString("base64url");
}

/** Constant-time comparison of the state returned by Instagram with the value in the cookie. */
export function stateMatches(expected: string | undefined, received: string | null): boolean {
  if (!expected || !received || expected.length !== received.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ received.charCodeAt(i);
  return diff === 0;
}

export interface StatePayload {
  state: string;
  messaging: boolean;
}

export function encodeStateCookie(payload: StatePayload): string {
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

export function decodeStateCookie(raw: string | undefined): StatePayload | null {
  if (!raw || raw.length > 512) return null;
  try {
    const value = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Partial<StatePayload>;
    if (typeof value.state !== "string" || typeof value.messaging !== "boolean") return null;
    return { state: value.state, messaging: value.messaging };
  } catch {
    return null;
  }
}

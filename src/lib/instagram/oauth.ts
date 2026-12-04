import { randomBytes } from "node:crypto";

/**
 * Builds the Business Login for Instagram authorisation URL. The user signs in on Instagram's own
 * page; VerifEye never sees the password. The `state` value is a CSRF token that the callback
 * must match against an httpOnly cookie.
 *
 * Scopes are the minimum needed. instagram_business_manage_messages is requested only when the
 * messaging feature is enabled, and it still requires App Review before non-developer users can grant it.
 */

export const INSTAGRAM_AUTHORIZE_URL = "https://www.instagram.com/oauth/authorize";

export const BASE_SCOPES = ["instagram_business_basic"] as const;
export const MESSAGING_SCOPES = ["instagram_business_manage_messages"] as const;

export interface AuthorizeOptions {
  clientId: string;
  redirectUri: string;
  state: string;
  includeMessaging: boolean;
}

export function buildAuthorizeUrl(opts: AuthorizeOptions): string {
  const scopes = [...BASE_SCOPES, ...(opts.includeMessaging ? MESSAGING_SCOPES : [])];
  const url = new URL(INSTAGRAM_AUTHORIZE_URL);
  url.searchParams.set("client_id", opts.clientId);
  url.searchParams.set("redirect_uri", opts.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", scopes.join(","));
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

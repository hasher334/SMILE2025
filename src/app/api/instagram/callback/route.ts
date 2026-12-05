import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { instagramConfigFromEnv } from "@/lib/instagram/config";
import { decodeStateCookie, STATE_COOKIE, stateMatches } from "@/lib/instagram/oauth";
import { connectInstagramAccount } from "@/lib/server/account";
import { accountDeps } from "@/lib/server/account-deps";
import { SESSION_COOKIE, SESSION_TTL_MS } from "@/lib/server/sessions";

export const runtime = "nodejs";

/**
 * OAuth callback for Business Login.
 *
 * Order matters: the state cookie is always cleared, the state is compared in constant time, and
 * only then is the code exchanged. Every outcome is a redirect to /settings with a short code, so
 * the browser never shows a raw JSON error and no token ever reaches the client.
 */
export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const store = await cookies();
  const payload = decodeStateCookie(store.get(STATE_COOKIE)?.value);

  const fail = (code: string): Response => {
    const res = NextResponse.redirect(new URL(`/settings?error=${code}`, req.url), 302);
    res.cookies.set(STATE_COOKIE, "", { path: "/api/instagram", maxAge: 0 });
    return res;
  };

  if (url.searchParams.get("error")) return fail("denied");
  if (!payload || !stateMatches(payload.state, url.searchParams.get("state"))) return fail("state_mismatch");

  const code = url.searchParams.get("code");
  if (!code || code.length > 2048) return fail("missing_code");

  const config = instagramConfigFromEnv();
  if (!config) return fail("not_configured");

  let deps: ReturnType<typeof accountDeps>;
  try {
    deps = accountDeps();
  } catch {
    return fail("server_error");
  }

  let outcome: Awaited<ReturnType<typeof connectInstagramAccount>>;
  try {
    outcome = await connectInstagramAccount(
      {
        code,
        clientId: config.clientId,
        clientSecret: config.clientSecret,
        redirectUri: config.redirectUri,
        includeMessaging: payload.messaging,
      },
      deps,
    );
  } catch {
    return fail("server_error");
  }
  if (!outcome.ok) return fail(outcome.reason);

  const res = NextResponse.redirect(new URL("/settings?connected=1", req.url), 302);
  res.cookies.set(STATE_COOKIE, "", { path: "/api/instagram", maxAge: 0 });
  res.cookies.set(SESSION_COOKIE, outcome.session.token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
  return res;
}

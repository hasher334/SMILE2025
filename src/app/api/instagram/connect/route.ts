import { NextResponse } from "next/server";
import { instagramConfigFromEnv } from "@/lib/instagram/config";
import { buildAuthorizeUrl, encodeStateCookie, newOauthState, STATE_COOKIE } from "@/lib/instagram/oauth";

export const runtime = "nodejs";

/**
 * Starts Sign in with Instagram (Business Login). Redirects the browser to Instagram's own sign-in
 * page, so VerifEye never sees the password. The CSRF state and the requested scope set go into an
 * httpOnly cookie that the callback reads. Returns 503 until the Meta app is configured.
 */
export async function GET(req: Request): Promise<Response> {
  const config = instagramConfigFromEnv();
  if (!config) {
    return Response.json(
      {
        error: "not_configured",
        message:
          "Instagram sign-in needs a Meta app with Business Login enabled and App Review for the requested permissions. Set INSTAGRAM_CLIENT_ID, INSTAGRAM_CLIENT_SECRET and INSTAGRAM_REDIRECT_URI.",
      },
      { status: 503, headers: { "cache-control": "no-store" } },
    );
  }

  const includeMessaging = new URL(req.url).searchParams.get("messaging") === "1";
  const state = newOauthState();
  const location = buildAuthorizeUrl({
    clientId: config.clientId,
    redirectUri: config.redirectUri,
    state,
    includeMessaging,
  });

  const res = NextResponse.redirect(location, 302);
  res.cookies.set(STATE_COOKIE, encodeStateCookie({ state, messaging: includeMessaging }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/instagram",
    maxAge: 600,
  });
  return res;
}

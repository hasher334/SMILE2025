import { cookies } from "next/headers";
import { buildAuthorizeUrl, newOauthState } from "@/lib/instagram/oauth";

export const runtime = "nodejs";

const STATE_COOKIE = "verifeye_ig_state";

/**
 * Starts Sign in with Instagram (Business Login). Redirects the browser to Instagram's own
 * authorisation page. Returns 503 if the Meta app is not configured, rather than faking a connection.
 */
export async function GET(req: Request): Promise<Response> {
  const clientId = process.env.INSTAGRAM_CLIENT_ID;
  const redirectUri = process.env.INSTAGRAM_REDIRECT_URI;
  if (!clientId || !redirectUri) {
    return Response.json(
      {
        error: "not_configured",
        message:
          "Instagram sign-in needs a Meta app with Business Login enabled and App Review for the requested permissions. Set INSTAGRAM_CLIENT_ID and INSTAGRAM_REDIRECT_URI.",
      },
      { status: 503 },
    );
  }

  const includeMessaging = new URL(req.url).searchParams.get("messaging") === "1";
  const state = newOauthState();
  const url = buildAuthorizeUrl({ clientId, redirectUri, state, includeMessaging });

  const store = await cookies();
  store.set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/instagram",
    maxAge: 600,
  });
  return Response.redirect(url, 302);
}

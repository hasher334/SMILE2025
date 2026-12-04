import { cookies } from "next/headers";
import { stateMatches } from "@/lib/instagram/oauth";

export const runtime = "nodejs";

const STATE_COOKIE = "verifeye_ig_state";

/**
 * OAuth callback. Validates the CSRF state first. Exchanging the code for a token needs the Meta
 * app secret and a registered redirect URI, so this build stops after validation and reports that
 * honestly rather than storing anything.
 */
export async function GET(req: Request): Promise<Response> {
  const url = new URL(req.url);
  if (url.searchParams.get("error")) {
    return Response.json({ error: "denied", message: "Sign-in was cancelled on Instagram." }, { status: 400 });
  }

  const store = await cookies();
  const expected = store.get(STATE_COOKIE)?.value;
  const received = url.searchParams.get("state");
  if (!stateMatches(expected, received)) {
    return Response.json({ error: "state_mismatch" }, { status: 400 });
  }
  store.delete({ name: STATE_COOKIE, path: "/api/instagram" });

  return Response.json(
    {
      error: "not_implemented",
      message:
        "The authorisation code was received and the state was verified. Token exchange is not implemented in this build; it must be added together with server-side secret storage.",
    },
    { status: 501 },
  );
}

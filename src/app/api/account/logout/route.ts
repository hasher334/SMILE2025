import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { signOut } from "@/lib/server/account";
import { accountDeps } from "@/lib/server/account-deps";
import { sameOrigin } from "@/lib/server/request";
import { SESSION_COOKIE } from "@/lib/server/sessions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Ends this browser's session. The connected account and its token are kept. */
export async function POST(req: Request): Promise<Response> {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers: { "cache-control": "no-store" } });
  }

  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      await signOut(token, accountDeps());
    } catch {
      // Clear the cookie regardless. The session row expires on its own after 30 days.
    }
  }

  const res = NextResponse.json({ signedOut: true }, { headers: { "cache-control": "no-store" } });
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { deleteAccount, resolveAccount } from "@/lib/server/account";
import { accountDeps } from "@/lib/server/account-deps";
import { sameOrigin } from "@/lib/server/request";
import { SESSION_COOKIE } from "@/lib/server/sessions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" };

/**
 * Disconnect and delete. Removes the stored access token, every session for the account and its
 * settings, then clears this browser's session cookie. If the delete fails, the cookie is kept and
 * the response says so, so the user knows nothing was removed.
 *
 * Deleting here does not revoke VerifEye's access at Instagram. The user removes the app from their
 * Instagram account's connected apps for that.
 */
export async function POST(req: Request): Promise<Response> {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403, headers: NO_STORE });
  }

  let deps: ReturnType<typeof accountDeps>;
  try {
    deps = accountDeps();
  } catch {
    return NextResponse.json({ error: "storage_unavailable" }, { status: 503, headers: NO_STORE });
  }

  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;

  let deleted = false;
  try {
    const account = token ? await resolveAccount(token, deps) : null;
    if (account) {
      await deleteAccount(account.igUserId, deps);
      deleted = true;
    }
  } catch {
    return NextResponse.json(
      { error: "delete_failed", message: "Your data could not be deleted. Nothing was removed. Try again." },
      { status: 500, headers: NO_STORE },
    );
  }

  const res = NextResponse.json({ deleted }, { headers: NO_STORE });
  res.cookies.set(SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return res;
}

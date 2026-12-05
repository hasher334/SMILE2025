import { cookies } from "next/headers";
import { resolveAccount } from "@/lib/server/account";
import { accountDeps } from "@/lib/server/account-deps";
import { SESSION_COOKIE } from "@/lib/server/sessions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" };

/**
 * The signed-in account for this browser: username and account type only. The access token and
 * the internal account id never leave the server.
 */
export async function GET(): Promise<Response> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;

  let deps: ReturnType<typeof accountDeps>;
  try {
    deps = accountDeps();
  } catch {
    return Response.json({ signedIn: false, storage: "unavailable" }, { status: 503, headers: NO_STORE });
  }

  try {
    const account = token ? await resolveAccount(token, deps) : null;
    if (!account) return Response.json({ signedIn: false, account: null }, { headers: NO_STORE });
    return Response.json(
      { signedIn: true, account: { username: account.username, accountType: account.accountType } },
      { headers: NO_STORE },
    );
  } catch {
    return Response.json({ signedIn: false, storage: "unavailable" }, { status: 503, headers: NO_STORE });
  }
}

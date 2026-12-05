"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Connected Instagram account, sign-out and disconnect. Talks only to this app's own account
 * routes, which never return a token.
 */

type AccountState =
  | { phase: "loading" }
  | { phase: "unavailable" }
  | { phase: "signed_out" }
  | { phase: "signed_in"; username: string; accountType: string };

const ACCOUNT_TYPE_LABEL: Record<string, string> = {
  BUSINESS: "Business",
  MEDIA_CREATOR: "Creator",
};

const ERROR_TEXT: Record<string, string> = {
  denied: "Sign-in was cancelled on Instagram.",
  state_mismatch: "The sign-in request could not be verified. Please try again.",
  missing_code: "Instagram did not return a sign-in code. Please try again.",
  not_configured: "Instagram sign-in is not configured on this deployment.",
  personal_account: "This is a personal Instagram account. Only professional (Business or Creator) accounts can sign in.",
  instagram_error: "Instagram rejected the sign-in. Please try again.",
  server_error: "VerifEye could not complete the connection. Try again later.",
};

const DISCONNECT_WARNING =
  "Disconnect and delete your VerifEye data? This deletes the stored access token, every sign-in session and your settings for this account. It does not remove VerifEye from your Instagram account. Remove VerifEye from your account's connected apps on Instagram to revoke its access.";

export function AccountCard({ signInConfigured }: { signInConfigured: boolean | null }) {
  const [state, setState] = useState<AccountState>({ phase: "loading" });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/account", { cache: "no-store" });
      if (!res.ok) {
        setState({ phase: "unavailable" });
        return;
      }
      const data = (await res.json()) as {
        signedIn: boolean;
        account: { username: string; accountType: string } | null;
      };
      setState(
        data.signedIn && data.account
          ? { phase: "signed_in", username: data.account.username, accountType: data.account.accountType }
          : { phase: "signed_out" },
      );
    } catch {
      setState({ phase: "unavailable" });
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("connected") === "1") {
      setMessage("Instagram account connected.");
    } else if (params.get("error")) {
      setMessage(ERROR_TEXT[params.get("error") ?? ""] ?? "Sign-in did not complete.");
    }
    if (params.has("connected") || params.has("error")) {
      window.history.replaceState(null, "", "/settings");
    }
    void load();
  }, [load]);

  const signOut = async () => {
    setBusy(true);
    try {
      await fetch("/api/account/logout", { method: "POST" });
      setState({ phase: "signed_out" });
      setMessage("Signed out in this browser. Your connected account is still stored.");
    } catch {
      setMessage("Sign-out failed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const disconnect = async () => {
    if (!window.confirm(DISCONNECT_WARNING)) return;
    setBusy(true);
    try {
      const res = await fetch("/api/account/delete", { method: "POST" });
      if (!res.ok) {
        setMessage("Your data could not be deleted. Nothing was removed. Try again.");
        return;
      }
      setState({ phase: "signed_out" });
      setMessage("Your VerifEye data for this account has been deleted.");
    } catch {
      setMessage("Your data could not be deleted. Nothing was removed. Try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <h2 className="section-title">Instagram account</h2>

      {state.phase === "loading" && <p className="muted">Checking sign-in…</p>}

      {state.phase === "unavailable" && (
        <p className="muted">Sign-in status is unavailable on this deployment.</p>
      )}

      {state.phase === "signed_out" && (
        <>
          <p className="fineprint">
            Not connected. Sign in with a professional (Business or Creator) Instagram account. Instagram shows its own sign-in page, and VerifEye never sees your password.
          </p>
          {signInConfigured === true && (
            <p>
              <a className="btn-primary" href="/api/instagram/connect">Connect with Instagram</a>
            </p>
          )}
          {signInConfigured === false && (
            <p className="fineprint">Instagram sign-in is not configured on this deployment.</p>
          )}
        </>
      )}

      {state.phase === "signed_in" && (
        <>
          <p>
            <strong>@{state.username}</strong>{" "}
            <span className="fineprint">({ACCOUNT_TYPE_LABEL[state.accountType] ?? state.accountType} account)</span>
          </p>
          <p className="fineprint">
            VerifEye can use only what Instagram grants this app. Your access token is stored encrypted on our server.
          </p>
          <div className="account-actions">
            <button type="button" className="btn-secondary" disabled={busy} onClick={signOut}>
              Sign out in this browser
            </button>
            <button type="button" className="btn-danger" disabled={busy} onClick={disconnect}>
              Disconnect and delete my data
            </button>
          </div>
        </>
      )}

      {message && (
        <p role="status" className="fineprint">
          {message}
        </p>
      )}
    </div>
  );
}

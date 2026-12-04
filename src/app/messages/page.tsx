import Link from "next/link";
import { featureById } from "@/lib/instagram/features";

export default function MessagesPage() {
  const configured = Boolean(process.env.INSTAGRAM_CLIENT_ID && process.env.INSTAGRAM_REDIRECT_URI);
  const personal = featureById("messages.personal_friends");
  const professional = featureById("messages.professional");

  return (
    <section>
      <h1 className="page-title">Messages</h1>

      <div className="card">
        <h2 className="section-title">Conversations with friends</h2>
        <p>
          {personal?.label} is <strong>unavailable</strong>. Instagram's official API does not cover direct messages on personal accounts.
          VerifEye does not read messages through passwords, cookies or scraping.
        </p>
        <p className="fineprint">{personal?.fallback}</p>
      </div>

      <div className="card">
        <h2 className="section-title">Professional account messaging</h2>
        <p>
          Status: <strong>restricted</strong>. Replies are possible only inside Meta's messaging window after a person has written to the account first.
          There is no cold outreach and no group messaging.
        </p>
        <ul className="fineprint">
          {professional?.conditions.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
        {configured ? (
          <Link className="btn-primary" href="/api/instagram/connect?messaging=1">
            Connect a professional account
          </Link>
        ) : (
          <p className="fineprint">
            Not configured in this build. Set INSTAGRAM_CLIENT_ID and INSTAGRAM_REDIRECT_URI after the Meta app is registered.
          </p>
        )}
      </div>

      <p className="muted">No conversations are shown, because none can be loaded in this build. The composer stays disabled rather than simulating messages.</p>
    </section>
  );
}

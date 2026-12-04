import Link from "next/link";
import { DEMO_ACCOUNTS, DEMO_POSTS } from "@/lib/demo/content";
import { Avatar, DemoTag } from "@/components/ui";

export default function ProfilePage() {
  const configured = Boolean(process.env.INSTAGRAM_CLIENT_ID && process.env.INSTAGRAM_REDIRECT_URI);
  const me = DEMO_ACCOUNTS[0];
  const tiles = DEMO_POSTS.slice(0, 6);

  return (
    <section>
      <header className="profile-head">
        <Avatar hue={me.hue} label={me.handle} size={88} />
        <div>
          <h1 className="page-title">{me.handle} <DemoTag /></h1>
          <p className="muted">{me.bio}</p>
          <p className="fineprint">
            Not connected. Your own professional account's posts appear here once you sign in with Instagram and the app is approved.
          </p>
          {configured ? (
            <Link className="btn-primary" href="/api/instagram/connect">
              Sign in with Instagram
            </Link>
          ) : (
            <p className="fineprint">Sign-in is not configured in this build.</p>
          )}
        </div>
      </header>

      <div className="grid">
        {tiles.map((p) => (
          <div
            key={p.id}
            className="tile"
            role="img"
            aria-label={`Demo post: ${p.caption.slice(0, 40)}`}
            style={{ background: `linear-gradient(160deg, hsl(${p.art[0]} 55% 75%), hsl(${p.art[1]} 60% 45%))` }}
          />
        ))}
      </div>
    </section>
  );
}

import { DEMO_STORIES } from "@/lib/demo/content";
import { Avatar } from "./ui";

/**
 * Horizontal Stories row. Demo accounts only. "Your story" is disabled until an account is connected.
 */
export function Stories() {
  return (
    <section className="stories" aria-label="Stories (demo)">
      <div className="story">
        <button type="button" className="story-ring own" disabled aria-label="Your story. Connect an account to share stories.">
          <span className="story-plus" aria-hidden="true">+</span>
        </button>
        <span className="story-name">Your story</span>
      </div>
      {DEMO_STORIES.map((s) => (
        <div className="story" key={s.id}>
          <button type="button" className="story-ring" aria-label={`Demo story from ${s.author.handle}`}>
            <Avatar hue={s.author.hue} label={s.author.handle} size={56} />
          </button>
          <span className="story-name">{s.author.handle.split(".")[0]}</span>
        </div>
      ))}
    </section>
  );
}

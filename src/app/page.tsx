import { PostCard } from "@/components/post-card";
import { Stories } from "@/components/stories";
import { DEMO_POSTS } from "@/lib/demo/content";

export default function HomePage() {
  return (
    <div className="feed">
      <Stories />
      {DEMO_POSTS.map((post) => (
        <PostCard key={post.id} post={post} />
      ))}
      <p className="fineprint center">You're caught up. Live feed access needs an authorised connection (see Settings).</p>
    </div>
  );
}

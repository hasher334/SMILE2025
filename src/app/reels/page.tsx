import { ReelCard } from "@/components/reel-card";
import { DEMO_REELS } from "@/lib/demo/content";

export default function ReelsPage() {
  return (
    <section className="reels" aria-label="Reels (demo)">
      {DEMO_REELS.map((reel) => (
        <ReelCard key={reel.id} reel={reel} />
      ))}
    </section>
  );
}

import { DEMO_POSTS, DEMO_REELS } from "@/lib/demo/content";
import { DemoTag } from "@/components/ui";

export default function ExplorePage() {
  const tiles = [
    ...DEMO_POSTS.map((p) => ({ id: p.id, art: p.art, text: p.caption })),
    ...DEMO_REELS.map((r) => ({ id: r.id, art: r.art, text: r.caption })),
  ];
  return (
    <section>
      <h1 className="page-title">Explore</h1>
      <p className="fineprint">
        Recommended content is not available through Instagram's official API. This grid shows demo items only.
      </p>
      <div className="grid">
        {tiles.map((t) => (
          <div
            key={t.id}
            className="tile"
            role="img"
            aria-label={`Demo tile: ${t.text}`}
            style={{ background: `linear-gradient(160deg, hsl(${t.art[0]} 55% 75%), hsl(${t.art[1]} 60% 45%))` }}
          >
            <span className="tile-label">
              <DemoTag /> {t.text.slice(0, 60)}
              {t.text.length > 60 ? "…" : ""}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

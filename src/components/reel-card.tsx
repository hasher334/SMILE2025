"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { extractClaims } from "@/lib/verification/screening";
import type { Assessment, Claim } from "@/lib/verification/types";
import type { DemoReel } from "@/lib/demo/content";
import { useSettings } from "./settings-context";
import { useInView, useVerification } from "./hooks";
import { DemoTag, VerificationStrip, formatTimestamp } from "./ui";
import { EvidencePanel } from "./evidence-panel";
import { PlayIcon } from "./icons";

/**
 * Reels with timestamped claims. A simulated playhead reveals each claim at its start time.
 * Claims that are still being researched show a pending indicator; nothing is blanket-rated.
 * This is a timeline over demo transcript text, not a video player.
 */
export function ReelCard({ reel }: { reel: DemoReel }) {
  const { settings, ready } = useSettings();
  const ref = useRef<HTMLElement>(null);
  const visible = useInView(ref);
  const [t, setT] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [open, setOpen] = useState<Assessment | null>(null);

  const allClaims: Array<Claim & { startSec: number }> = useMemo(
    () =>
      reel.segments.flatMap((seg) =>
        extractClaims(seg.text, { startSec: seg.startSec }).claims.map((c) => ({
          ...c,
          id: `${reel.id}-${c.id}`,
          startSec: seg.startSec,
        })),
      ),
    [reel],
  );

  const revealed = useMemo(() => allClaims.filter((c) => c.startSec <= t), [allClaims, t]);
  const timestamps = useMemo(() => Object.fromEntries(allClaims.map((c) => [c.id, c.startSec])), [allClaims]);

  const categoryOn = settings.categories.includes(reel.category);
  const verifyOn = ready && settings.enabled && categoryOn;
  const state = useVerification(revealed, settings.mode, verifyOn, visible);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      setT((prev) => Math.min(prev + 1, reel.durationSec));
    }, 1000);
    return () => window.clearInterval(id);
  }, [playing, reel.durationSec]);

  useEffect(() => {
    if (t >= reel.durationSec) setPlaying(false);
  }, [t, reel.durationSec]);

  const progress = Math.min(100, (t / reel.durationSec) * 100);

  return (
    <article className="reel" ref={ref} aria-label={`Reel by ${reel.author.handle} (demo)`}>
      <div
        className="reel-media"
        style={{ background: `linear-gradient(170deg, hsl(${reel.art[0]} 55% 70%), hsl(${reel.art[1]} 60% 40%))` }}
        role="img"
        aria-label="Placeholder artwork for demo Reel"
      >
        <button
          type="button"
          className="reel-play"
          onClick={() => setPlaying((p) => !p)}
          aria-label={playing ? "Pause demo timeline" : "Play demo timeline"}
        >
          {playing ? <span aria-hidden="true">❚❚</span> : <PlayIcon size={28} />}
        </button>
        <div className="reel-time" aria-live="off">
          {formatTimestamp(t)} / {formatTimestamp(reel.durationSec)}
        </div>
        <div className="progress" aria-hidden="true">
          <span style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="reel-body">
        <p className="caption">
          <strong>{reel.author.handle}</strong> <DemoTag /> {reel.caption}
        </p>
        {settings.enabled && !categoryOn && <p className="fineprint">Verification is off for this category.</p>}
        {settings.enabled && categoryOn && (
          <VerificationStrip state={state} mode={settings.mode} onOpen={setOpen} timestamps={timestamps} />
        )}
      </div>

      {open && <EvidencePanel assessment={open} onClose={() => setOpen(null)} />}
    </article>
  );
}

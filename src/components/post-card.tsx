"use client";

import { useMemo, useRef, useState } from "react";
import { extractClaims } from "@/lib/verification/screening";
import type { Assessment } from "@/lib/verification/types";
import type { DemoPost } from "@/lib/demo/content";
import { useSettings } from "./settings-context";
import { useInView, useVerification } from "./hooks";
import { Avatar, DemoTag, VerificationStrip } from "./ui";
import { EvidencePanel } from "./evidence-panel";
import { BookmarkIcon, CommentIcon, HeartIcon } from "./icons";

export function PostCard({ post }: { post: DemoPost }) {
  const { settings, ready } = useSettings();
  const ref = useRef<HTMLElement>(null);
  const visible = useInView(ref);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const [open, setOpen] = useState<Assessment | null>(null);

  const categoryOn = settings.categories.includes(post.category);
  const claims = useMemo(() => extractClaims(post.caption).claims, [post.caption]);
  const verifyOn = ready && settings.enabled && categoryOn;
  const state = useVerification(claims, settings.mode, verifyOn, visible);

  const likeCount = post.likes + (liked ? 1 : 0);

  return (
    <article className="post" ref={ref} aria-label={`Post by ${post.author.handle}`}>
      <header className="post-head">
        <Avatar hue={post.author.hue} label={post.author.handle} size={32} />
        <div className="post-meta">
          <strong>{post.author.handle}</strong> <DemoTag />
          <span className="muted"> · {post.postedAgo}</span>
        </div>
      </header>

      <div
        className="media"
        role="img"
        aria-label={`Placeholder artwork for demo post by ${post.author.handle}`}
        style={{
          background: `linear-gradient(160deg, hsl(${post.art[0]} 55% 78%), hsl(${post.art[1]} 60% 52%))`,
        }}
      />

      <div className="post-actions">
        <button
          type="button"
          className={`icon-btn${liked ? " on" : ""}`}
          onClick={() => setLiked((v) => !v)}
          aria-pressed={liked}
          aria-label={liked ? "Unlike (local to this device)" : "Like (local to this device)"}
        >
          <HeartIcon size={24} filled={liked} />
        </button>
        <span className="action-static" aria-label={`${post.comments} comments`}>
          <CommentIcon size={24} /> <span className="muted">{post.comments}</span>
        </span>
        <button
          type="button"
          className={`icon-btn end${saved ? " on" : ""}`}
          onClick={() => setSaved((v) => !v)}
          aria-pressed={saved}
          aria-label={saved ? "Remove bookmark (local to this device)" : "Bookmark (local to this device)"}
        >
          <BookmarkIcon size={24} filled={saved} />
        </button>
      </div>

      <p className="likes">{likeCount.toLocaleString()} likes</p>
      <p className="caption">
        <strong>{post.author.handle}</strong> {post.caption}
      </p>

      {settings.enabled && !categoryOn && <p className="fineprint">Verification is off for this category.</p>}
      {settings.enabled && categoryOn && <VerificationStrip state={state} mode={settings.mode} onOpen={setOpen} />}

      {open && <EvidencePanel assessment={open} onClose={() => setOpen(null)} />}
    </article>
  );
}

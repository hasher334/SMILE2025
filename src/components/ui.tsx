"use client";

import type { Assessment, Classification, VerificationMode } from "@/lib/verification/types";
import type { VerificationState } from "./hooks";

/** Understated labels and tones. Pending is drawn with a dashed outline, never as a result. */
export const CLASSIFICATION_LABEL: Record<Classification, { text: string; tone: "info" | "caution" | "alert" | "neutral" | "pending" }> = {
  supported_by_evidence: { text: "Supported by evidence", tone: "info" },
  missing_important_context: { text: "Missing important context", tone: "caution" },
  misleading: { text: "Misleading", tone: "alert" },
  contradicted_by_evidence: { text: "Contradicted by evidence", tone: "alert" },
  insufficient_evidence: { text: "Insufficient evidence", tone: "neutral" },
  disputed: { text: "Disputed", tone: "caution" },
  opinion: { text: "Opinion", tone: "neutral" },
  verification_in_progress: { text: "Verification in progress", tone: "pending" },
};

export function formatTimestamp(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function Avatar({ hue, label, size = 32 }: { hue: number; label: string; size?: number }) {
  const initials = label
    .split(/[.\s]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <span
      className="avatar"
      style={{ width: size, height: size, background: `linear-gradient(135deg, hsl(${hue} 70% 62%), hsl(${(hue + 40) % 360} 65% 48%))` }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

/**
 * Verification chips for one content item. Visible only when verification is on.
 * Enhanced Awareness emphasises misleading and contradicted claims; Research Mode adds the explanation.
 */
export function VerificationStrip({
  state,
  mode,
  onOpen,
  timestamps,
}: {
  state: VerificationState;
  mode: VerificationMode;
  onOpen: (a: Assessment) => void;
  /** Optional map from claim id to a timestamp label, for Reels. */
  timestamps?: Record<string, number>;
}) {
  if (state.status === "idle") return null;
  if (state.status === "loading") {
    return <div className="vstrip" aria-live="polite"><span className="chip pending">Checking claims…</span></div>;
  }
  if (state.status === "error") {
    return <div className="vstrip" aria-live="polite"><span className="chip pending">Verification unavailable right now</span></div>;
  }

  const visible = state.assessments.filter((a) => a.classification !== "opinion");
  if (visible.length === 0) return null;

  return (
    <div className="vstrip">
      {visible.map((a) => {
        const meta = CLASSIFICATION_LABEL[a.classification];
        const emphasised =
          mode === "enhanced" && (a.classification === "misleading" || a.classification === "contradicted_by_evidence");
        const ts = timestamps?.[a.claimId];
        return (
          <div key={a.claimId} className="vitem">
            <button
              type="button"
              className={`chip tone-${meta.tone}${emphasised ? " emphasised" : ""}`}
              onClick={() => onOpen(a)}
              aria-label={`${meta.text}${ts !== undefined ? ` at ${formatTimestamp(ts)}` : ""}. Open evidence.`}
            >
              {ts !== undefined && <span className="ts">{formatTimestamp(ts)}</span>}
              <span className={`dot tone-${meta.tone}`} aria-hidden="true" />
              {meta.text}
              {a.fromCache && <span className="muted"> · cached</span>}
            </button>
            {mode === "research" && <p className="vexplain">{a.explanation}</p>}
          </div>
        );
      })}
      {state.status === "ready" && !state.evidenceConfigured && (
        <p className="fineprint">No evidence source is configured on this deployment, so claims stay pending.</p>
      )}
    </div>
  );
}

export function DemoTag() {
  return <span className="demo-tag" title="Demonstration data, not a live account">Demo</span>;
}

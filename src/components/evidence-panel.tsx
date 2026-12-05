"use client";

import { useEffect, useRef } from "react";
import type { Assessment } from "@/lib/verification/types";
import { CloseIcon } from "./icons";
import { CLASSIFICATION_LABEL } from "./ui";
import { AI_NOTE } from "@/lib/legal/content";

/**
 * Evidence panel. Shows the claim, the explanation, real retrieved sources and the limits of the
 * assessment. A pending result is shown as pending: no verdict, no citations, no claim of completion.
 */
export function EvidencePanel({ assessment, onClose }: { assessment: Assessment; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const pending = assessment.status === "pending";
  const meta = CLASSIFICATION_LABEL[assessment.classification];

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <section
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="evidence-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="sheet-head">
          <h2 id="evidence-title">Evidence</h2>
          <button ref={closeRef} type="button" className="icon-btn" onClick={onClose} aria-label="Close evidence panel">
            <CloseIcon size={20} />
          </button>
        </header>

        <p className="sheet-claim">“{assessment.claimText}”</p>
        <p>
          <span className={`chip tone-${meta.tone}`}>
            <span className={`dot tone-${meta.tone}`} aria-hidden="true" />
            {meta.text}
          </span>
        </p>

        <p className="sheet-explain">{assessment.explanation}</p>

        {pending ? (
          <p className="fineprint">
            No verdict has been recorded. Evidence has not been retrieved or validated for this claim yet.
          </p>
        ) : (
          <>
            <h3>Sources</h3>
            {assessment.citations.length === 0 ? (
              <p className="fineprint">No retrieved source was cited for this assessment.</p>
            ) : (
              <ul className="sources">
                {assessment.citations.map((c) => (
                  <li key={c.id}>
                    <a href={c.url} target="_blank" rel="noopener noreferrer">
                      {c.title}
                    </a>
                    <div className="fineprint">
                      {c.publisher ?? "Unknown publisher"}
                      {c.publishedAt ? ` · ${c.publishedAt}` : ""}
                    </div>
                    {c.excerpt && <blockquote>{c.excerpt}</blockquote>}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}

        {assessment.limitations.length > 0 && (
          <>
            <h3>Limitations</h3>
            <ul>
              {assessment.limitations.map((l, i) => (
                <li key={i}>{l}</li>
              ))}
            </ul>
          </>
        )}

        <footer className="fineprint">
          {assessment.researchedAt
            ? `Researched ${new Date(assessment.researchedAt).toLocaleString()} · method ${assessment.methodologyVersion}${
                assessment.fromCache ? " · from cache" : ""
              }`
            : "Not yet researched."}
        </footer>

        <p className="fineprint ai-note">{AI_NOTE}</p>

        <button type="button" className="btn-secondary" disabled>
          Challenge this assessment (review queue not built yet)
        </button>
      </section>
    </div>
  );
}

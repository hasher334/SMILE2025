"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { Assessment, Claim, VerificationMode, VerifyResponse } from "@/lib/verification/types";

/** True while the element is at least half on screen. */
export function useInView<T extends Element>(ref: RefObject<T | null>): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.intersectionRatio >= 0.5), {
      threshold: [0, 0.5, 1],
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return visible;
}

export type VerificationState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; assessments: Assessment[]; evidenceConfigured: boolean };

/**
 * Requests verification for claims only while the item is visible and verification is on.
 * Scrolling away aborts the in-flight request, so no work is spent on content the user has left.
 */
export function useVerification(
  claims: Claim[],
  mode: VerificationMode,
  enabled: boolean,
  visible: boolean,
): VerificationState {
  const [state, setState] = useState<VerificationState>({ status: "idle" });
  const claimsKey = claims.map((c) => `${c.id}:${c.text}`).join("|");

  useEffect(() => {
    if (!enabled || !visible || claims.length === 0) {
      setState({ status: "idle" });
      return;
    }
    const controller = new AbortController();
    setState({ status: "loading" });

    fetch("/api/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ claims, mode }),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) throw new Error(`verify responded ${res.status}`);
        return (await res.json()) as VerifyResponse;
      })
      .then((data) => {
        setState({ status: "ready", assessments: data.assessments, evidenceConfigured: data.evidenceProviderConfigured });
      })
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: "error" });
      });

    return () => controller.abort();
    // claims is represented by claimsKey; the array identity may change on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claimsKey, mode, enabled, visible]);

  return state;
}

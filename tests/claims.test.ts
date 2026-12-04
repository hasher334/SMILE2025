import { describe, expect, it } from "vitest";
import { claimKey, extractClaims, normalizeClaim, screenSentence } from "@/lib/verification/claims";

describe("Level 2 screening", () => {
  it.each([
    ["The unemployment rate fell to 3.4% in March 2025.", true],
    ["Water boils at 100 degrees Celsius at sea level.", true],
    ["Revenue increased by 12 percent last quarter.", true],
  ])("treats checkable assertions as factual: %s", (text, expected) => {
    expect(screenSentence(text).factual).toBe(expected);
  });

  it.each([
    ["I think this sunset is gorgeous.", "opinion"],
    ["This is the best pizza in town.", "opinion"],
    ["Will it rain tomorrow?", "question"],
    ["Inflation will reach 10% next year.", "prediction, not verifiable as a present fact"],
    ["lol that was so funny today", "humour"],
    ["I went to the market and bought apples.", "personal experience"],
    ["Just vibes.", "too short to be a checkable assertion"],
  ])("does not send to research: %s", (text, reason) => {
    const result = screenSentence(text);
    expect(result.factual).toBe(false);
    expect(result.reason).toBe(reason);
  });

  it("splits a multi-sentence item and keeps only factual sentences as claims", () => {
    const { claims, skipped } = extractClaims(
      "Honestly this place is great. The city population was 2.1 million in 2020. Want to come?",
    );
    expect(claims.map((c) => c.id)).toEqual(["c1"]);
    expect(claims[0].text).toBe("The city population was 2.1 million in 2020.");
    expect(skipped.length).toBe(2);
  });

  it("carries a timestamp through for Reels claims", () => {
    const { claims } = extractClaims("Inflation is currently 8% in the United States.", { startSec: 8 });
    expect(claims[0].startSec).toBe(8);
  });
});

describe("claim normalisation and cache keys", () => {
  it("treats case, accents and spacing differences as the same claim", () => {
    expect(claimKey("Café prices rose 5%.")).toBe(claimKey("  cafe   prices rose 5%  "));
  });

  it("keeps numbers and dates significant so near-identical claims do not share a verdict", () => {
    expect(claimKey("Revenue rose 5% in 2024.")).not.toBe(claimKey("Revenue rose 5% in 2025."));
    expect(normalizeClaim("Rate is 3.4%")).toContain("3.4%");
  });
});

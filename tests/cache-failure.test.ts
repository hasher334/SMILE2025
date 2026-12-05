import { describe, expect, it } from "vitest";
import { verifyClaims } from "@/lib/verification/pipeline";
import type { CachedRecord, ClaimStore } from "@/lib/verification/cache";

const BROKEN_STORE: ClaimStore = {
  get: async () => {
    throw new Error("connection refused");
  },
  put: async (_key: string, _record: CachedRecord) => {
    throw new Error("connection refused");
  },
};

describe("a failing claim cache", () => {
  it("does not fail verification: the claim comes back pending instead of an error", async () => {
    const assessments = await verifyClaims(
      [{ id: "c1", text: "The bridge opened in 1998 and carries 40,000 vehicles a day." }],
      "passive",
      { store: BROKEN_STORE, ai: null, evidence: null },
    );

    expect(assessments).toHaveLength(1);
    expect(assessments[0]?.status).toBe("pending");
    expect(assessments[0]?.classification).toBe("verification_in_progress");
  });
});

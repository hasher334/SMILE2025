import { z } from "zod";
import { CLASSIFICATIONS } from "./types";

/** Strict schema for the Level 2 screening response from any AI provider. */
export const ScreeningResultSchema = z
  .object({
    items: z
      .array(
        z
          .object({
            id: z.string().max(16),
            factual: z.boolean(),
            reason: z.string().max(200),
          })
          .strict(),
      )
      .max(50),
  })
  .strict();

export type ScreeningResult = z.infer<typeof ScreeningResultSchema>;

/**
 * Strict schema for the Level 3/4 judge. The judge may only cite evidence ids
 * that were supplied in the prompt; citedEvidenceIds is checked against that set.
 */
export const JudgeResultSchema = z
  .object({
    classification: z.enum(CLASSIFICATIONS),
    explanation: z.string().min(1).max(1200),
    limitations: z.array(z.string().max(300)).max(5),
    citedEvidenceIds: z.array(z.string().max(16)).max(10),
  })
  .strict();

export type JudgeResult = z.infer<typeof JudgeResultSchema>;

/** Parse untrusted model output. Returns null instead of throwing so callers can fail closed. */
export function parseStrict<T extends z.ZodTypeAny>(schema: T, raw: unknown): z.infer<T> | null {
  let value = raw;
  if (typeof raw === "string") {
    try {
      value = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  const parsed = schema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

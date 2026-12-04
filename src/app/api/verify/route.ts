import { z } from "zod";
import { verifyClaims } from "@/lib/verification/pipeline";
import { getPipelineDeps } from "@/lib/verification/runtime";
import { rateLimit } from "@/lib/server/ratelimit";
import type { VerifyResponse } from "@/lib/verification/types";

export const runtime = "nodejs";

const RequestSchema = z
  .object({
    claims: z
      .array(
        z
          .object({
            id: z.string().min(1).max(16),
            text: z.string().min(1).max(500),
            startSec: z.number().min(0).max(24 * 3600).optional(),
          })
          .strict(),
      )
      .min(1)
      .max(20),
    mode: z.enum(["passive", "enhanced", "research"]),
  })
  .strict();

const LIMIT_PER_MINUTE = 30;

function clientKey(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || req.headers.get("x-real-ip") || "local";
}

export async function POST(req: Request): Promise<Response> {
  const limit = rateLimit(`verify:${clientKey(req)}`, LIMIT_PER_MINUTE, 60_000);
  if (!limit.allowed) {
    return Response.json(
      { error: "rate_limited", retryAfterSec: limit.retryAfterSec },
      { status: 429, headers: { "retry-after": String(limit.retryAfterSec) } },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const parsed = RequestSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "invalid_request" }, { status: 400 });
  }

  const deps = getPipelineDeps();
  const assessments = await verifyClaims(parsed.data.claims, parsed.data.mode, deps);

  const payload: VerifyResponse = {
    assessments,
    evidenceProviderConfigured: deps.evidence !== null,
  };
  return Response.json(payload, { headers: { "cache-control": "no-store" } });
}

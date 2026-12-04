/**
 * Fixed-window rate limiter kept in process memory. Suitable for a single instance and for the
 * proof of concept. Production should use a shared store (Redis or Postgres) so limits hold
 * across instances.
 */
const windows = new Map<string, { count: number; resetAt: number }>();

export interface RateResult {
  allowed: boolean;
  remaining: number;
  retryAfterSec: number;
}

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): RateResult {
  const current = windows.get(key);
  if (!current || current.resetAt <= now) {
    windows.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1, retryAfterSec: 0 };
  }
  current.count += 1;
  const allowed = current.count <= limit;
  return {
    allowed,
    remaining: Math.max(0, limit - current.count),
    retryAfterSec: allowed ? 0 : Math.ceil((current.resetAt - now) / 1000),
  };
}

/** Clear all windows. Tests only. */
export function resetRateLimits(): void {
  windows.clear();
}

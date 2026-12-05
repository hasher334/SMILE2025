/**
 * Cross-site request guard for state-changing account routes. SameSite=Lax cookies already keep
 * cross-site POSTs from carrying the session; this adds an explicit Origin check on top.
 * Fails closed: a missing Origin or Host header is rejected.
 */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

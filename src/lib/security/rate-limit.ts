/**
 * rate-limit.ts — tiny in-memory per-key rate limiter (best-effort;
 * per server instance, resets on restart). Expired entries are
 * evicted on access and the map is hard-capped, so an attacker
 * spraying unique keys cannot grow it without bound.
 */

const MAX_ENTRIES = 10_000;
const hits = new Map<string, { count: number; resetAt: number }>();

function evictExpired(now: number): void {
  for (const [key, entry] of hits) {
    if (now > entry.resetAt) hits.delete(key);
  }
}

/** Allow `limit` calls per `windowMs` for `key`. False when over. */
export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || now > entry.resetAt) {
    if (hits.size >= MAX_ENTRIES) {
      evictExpired(now);
      // Still full of live entries: drop the oldest-inserted ones.
      while (hits.size >= MAX_ENTRIES) {
        const oldest = hits.keys().next().value;
        if (oldest === undefined) break;
        hits.delete(oldest);
      }
    }
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}

/** Client IP for rate-limit keys (first x-forwarded-for hop). */
export function clientIp(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

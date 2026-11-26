interface Bucket {
  count: number;
  resetAt: number;
}

declare global {
  var __archeRateBuckets: Map<string, Bucket> | undefined;
}

function getStore(): Map<string, Bucket> {
  if (!global.__archeRateBuckets) {
    global.__archeRateBuckets = new Map<string, Bucket>();
  }
  return global.__archeRateBuckets;
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const store = getStore();
  const now = Date.now();
  const existing = store.get(key);

  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (existing.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

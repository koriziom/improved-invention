type Bucket = {
  tokens: number;
  lastRefill: number;
  capacity: number;
  refillIntervalMs: number;
  refillAmount: number;
  lastAccess: number;
};

const buckets = new Map<string, Bucket>();
const BUCKET_TTL_MS = 10 * 60_000; // expire buckets after 10 minutes of inactivity

function cleanupBuckets(now: number) {
  for (const [key, bucket] of buckets) {
    if (now - bucket.lastAccess > BUCKET_TTL_MS) {
      buckets.delete(key);
    }
  }
}

function getBucket(key: string, capacity: number, perMinute: number): Bucket {
  const refillIntervalMs = 60_000;
  const refillAmount = perMinute; // full refill per minute
  const existing = buckets.get(key);
  const now = Date.now();
  cleanupBuckets(now);
  if (existing) {
    // Refill if a minute passed
    if (now - existing.lastRefill >= refillIntervalMs) {
      existing.tokens = Math.min(existing.capacity, existing.tokens + existing.refillAmount);
      existing.lastRefill = now;
    }
    existing.lastAccess = now;
    return existing;
  }
  const bucket: Bucket = {
    tokens: capacity,
    lastRefill: now,
    capacity,
    refillIntervalMs,
    refillAmount,
    lastAccess: now,
  };
  buckets.set(key, bucket);
  return bucket;
}

export function allowRequest(key: string, capacity: number, perMinute: number): boolean {
  const bucket = getBucket(key, capacity, perMinute);
  if (bucket.tokens > 0) {
    bucket.tokens -= 1;
    return true;
  }
  return false;
}

export function remainingRequests(key: string, capacity: number, perMinute: number): number {
  return getBucket(key, capacity, perMinute).tokens;
}



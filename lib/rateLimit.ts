type Bucket = {
  tokens: number;
  lastRefill: number;
  capacity: number;
  refillIntervalMs: number;
  refillAmount: number;
};

const buckets = new Map<string, Bucket>();

function getBucket(key: string, capacity: number, perMinute: number): Bucket {
  const refillIntervalMs = 60_000;
  const refillAmount = perMinute; // full refill per minute
  const existing = buckets.get(key);
  const now = Date.now();
  if (existing) {
    // Refill if a minute passed
    if (now - existing.lastRefill >= refillIntervalMs) {
      existing.tokens = Math.min(existing.capacity, existing.tokens + existing.refillAmount);
      existing.lastRefill = now;
    }
    return existing;
  }
  const bucket: Bucket = {
    tokens: capacity,
    lastRefill: now,
    capacity,
    refillIntervalMs,
    refillAmount,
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



/** 每 socket 事件频率限制 */

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export function checkRateLimit(key: string, maxPerSecond: number, now = Date.now()): boolean {
  const bucket = buckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + 1000 });
    return true;
  }
  if (bucket.count >= maxPerSecond) return false;
  bucket.count++;
  return true;
}

export function clearRateLimit(key: string): void {
  buckets.delete(key);
}

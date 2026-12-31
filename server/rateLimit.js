// Best-effort in-memory rate limiter (10 requests per minute per IP, fixes W12).
// Note for docs: Serverless function memory is per-instance and not shared across regions.

const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS = 10;

const hitsByIp = new Map();

export function getClientIp(req) {
  const forwarded = req?.headers?.['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  const realIp = req?.headers?.['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }
  return req?.socket?.remoteAddress || 'unknown';
}

export function checkRateLimit(req, now = Date.now()) {
  const ip = getClientIp(req);
  const windowStart = now - WINDOW_MS;

  // Periodic cleanup if map grows large
  if (hitsByIp.size > 500) {
    for (const [key, timestamps] of hitsByIp.entries()) {
      const fresh = timestamps.filter((t) => t > windowStart);
      if (fresh.length === 0) {
        hitsByIp.delete(key);
      } else {
        hitsByIp.set(key, fresh);
      }
    }
  }

  const existing = (hitsByIp.get(ip) || []).filter((t) => t > windowStart);

  if (existing.length >= MAX_REQUESTS) {
    const oldest = existing[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + WINDOW_MS - now) / 1000)
    );
    hitsByIp.set(ip, existing);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds,
    };
  }

  existing.push(now);
  hitsByIp.set(ip, existing);
  return {
    allowed: true,
    remaining: MAX_REQUESTS - existing.length,
    retryAfterSeconds: 0,
  };
}
/**
 * Rate limiting utility — Edge-compatible, in-memory store.
 *
 * Designed for easy migration to Upstash Redis:
 * Replace the `checkRateLimit` implementation with:
 *   import { Ratelimit } from '@upstash/ratelimit'
 *   import { Redis } from '@upstash/redis'
 * and keep the same return interface.
 */

interface RateLimitResult {
  success: boolean
  limit: number
  remaining: number
  retryAfter?: number // seconds
}

interface Attempt {
  count: number
  windowStart: number
}

// In-memory store — lives per edge isolate
// On Upstash migration: replace this Map with Redis calls
const store = new Map<string, Attempt>()

const WINDOW_MS = 60 * 1000  // 1 minute window
const MAX_ATTEMPTS = 10       // max attempts per window per IP

/**
 * Check and record a rate limit attempt for a given key (e.g. IP address).
 * Returns success=false when the limit is exceeded.
 *
 * Migration note: swap this function body for Upstash Ratelimit.limit(key)
 * The return shape matches @upstash/ratelimit's response.
 */
export function checkRateLimit(key: string): RateLimitResult {
  const now = Date.now()
  const attempt = store.get(key)

  // First attempt or window expired — reset
  if (!attempt || now - attempt.windowStart > WINDOW_MS) {
    store.set(key, { count: 1, windowStart: now })
    return { success: true, limit: MAX_ATTEMPTS, remaining: MAX_ATTEMPTS - 1 }
  }

  attempt.count++

  if (attempt.count > MAX_ATTEMPTS) {
    const retryAfter = Math.ceil((attempt.windowStart + WINDOW_MS - now) / 1000)
    return { success: false, limit: MAX_ATTEMPTS, remaining: 0, retryAfter }
  }

  return { success: true, limit: MAX_ATTEMPTS, remaining: MAX_ATTEMPTS - attempt.count }
}
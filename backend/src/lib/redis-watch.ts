/**
 * Redis runs with a memory cap and `noeviction` (the job queue needs that): when it fills, it refuses new writes and jobs, events and workflows
 * start failing. These pure helpers read `INFO memory` and decide when the owner should hear about it (job `redis-memory`).
 */

export type RedisMemory = { used: number; max: number }

/** `used_memory` and `maxmemory` in bytes from the text of `INFO memory`; null when there is no cap (max 0) or the text is not INFO. */
export function parseRedisMemory(info: string): RedisMemory | null {
  const num = (k: string) => {
    const m = info.match(new RegExp(`^${k}:(\\d+)`, "m"))
    return m ? Number(m[1]) : null
  }
  const used = num("used_memory")
  const max = num("maxmemory")
  if (used === null || max === null || max <= 0) return null
  return { used, max }
}

/** how full the cap is, 0 to 1 */
export const redisFill = (m: RedisMemory) => Math.min(1, m.used / m.max)

/** true when the owner should be told: at or above `limit` (default 70%), and not already told within `quietMs` (default 6 hours) */
export function shouldAlert(m: RedisMemory, lastAlertAt: number | null, now: number, limit = 0.7, quietMs = 6 * 3600 * 1000): boolean {
  if (redisFill(m) < limit) return false
  return lastAlertAt === null || now - lastAlertAt >= quietMs
}

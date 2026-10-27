/**
 * Per-phone lock on password sign-in, so a customer's password cannot be guessed over and over. The IP rate
 * limit alone is not enough: a direct caller can rotate X-Forwarded-For to get a fresh bucket each time
 * (clientIp trusts XFF from a private peer). This counter is keyed on the phone, not the IP, so it holds either
 * way. Cleared on a correct password.
 *
 * ponytail: in-memory per process, like rate-limit.ts and roles.ts — right for the single server this runs on.
 * Move it to Redis if it ever scales out.
 */
const MAX_TRIES = 8 // wrong passwords allowed before the lock
const WINDOW_MS = 15 * 60_000 // tries older than this no longer count
const LOCK_MS = 15 * 60_000 // how long the lock lasts once tripped

type Entry = { fails: number[]; lockedUntil: number }
const byPhone = new Map<string, Entry>()

/** Milliseconds the phone is locked for, or 0 when sign-in may proceed. */
export function loginLockedFor(phone: string, now = Date.now()): number {
  const e = byPhone.get(phone)
  if (!e) return 0
  return e.lockedUntil > now ? e.lockedUntil - now : 0
}

/** Record a wrong password. Returns the lock time in ms once the limit is reached, else 0. */
export function noteFailedLogin(phone: string, now = Date.now()): number {
  const e = byPhone.get(phone) || { fails: [], lockedUntil: 0 }
  e.fails = e.fails.filter((t) => now - t < WINDOW_MS)
  e.fails.push(now)
  if (e.fails.length >= MAX_TRIES) {
    e.lockedUntil = now + LOCK_MS
    e.fails = []
  }
  byPhone.set(phone, e)
  // keep the map from growing without bound on a wide attack
  if (byPhone.size > 10_000) for (const [k, v] of byPhone) if (v.lockedUntil < now && !v.fails.some((t) => now - t < WINDOW_MS)) byPhone.delete(k)
  return loginLockedFor(phone, now)
}

/** A correct password clears the count and any lock. */
export function clearFailedLogins(phone: string) {
  byPhone.delete(phone)
}

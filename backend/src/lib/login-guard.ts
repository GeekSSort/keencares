import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * Per-account lock on password sign-in, so one account's password cannot be guessed over and over. The IP rate
 * limit alone is not enough: a direct caller can rotate X-Forwarded-For to get a fresh bucket each time (clientIp
 * trusts XFF from a private peer), or simply come from many addresses. These counters are keyed on the account —
 * the phone, or the e-mail — not the IP, so they hold either way. A correct password clears the count.
 *
 * ponytail: in-memory per process, like rate-limit.ts and roles.ts — right for the single server this runs on.
 * Move it to Redis if it ever scales out.
 */
type Entry = { fails: number[]; lockedUntil: number }

export type LoginLock = {
  /** Milliseconds the key is locked for, or 0 when sign-in may proceed. */
  lockedFor: (key: string, now?: number) => number
  /** Record a wrong password. Returns the lock time in ms once the limit is reached, else 0. */
  noteFailed: (key: string, now?: number) => number
  /** A correct password clears the count and any lock. */
  clear: (key: string) => void
}

/** A fresh lock: `maxTries` wrong tries within `windowMs` trips a lock that lasts `lockMs`. */
export function makeLoginLock(maxTries: number, windowMs: number, lockMs: number): LoginLock {
  const byKey = new Map<string, Entry>()
  const lockedFor = (key: string, now = Date.now()): number => {
    const e = byKey.get(key)
    return e && e.lockedUntil > now ? e.lockedUntil - now : 0
  }
  const noteFailed = (key: string, now = Date.now()): number => {
    const e = byKey.get(key) || { fails: [], lockedUntil: 0 }
    e.fails = e.fails.filter((t) => now - t < windowMs)
    e.fails.push(now)
    if (e.fails.length >= maxTries) {
      e.lockedUntil = now + lockMs
      e.fails = []
    }
    byKey.set(key, e)
    // keep the map from growing without bound on a wide attack
    if (byKey.size > 10_000) for (const [k, v] of byKey) if (v.lockedUntil < now && !v.fails.some((t) => now - t < windowMs)) byKey.delete(k)
    return lockedFor(key, now)
  }
  const clear = (key: string) => void byKey.delete(key)
  return { lockedFor, noteFailed, clear }
}

// The phone sign-in lock (POST /store/phone-auth/login): 8 wrong in 15 minutes trips a 15-minute lock.
const phoneLock = makeLoginLock(8, 15 * 60_000, 15 * 60_000)
export const loginLockedFor = phoneLock.lockedFor
export const noteFailedLogin = phoneLock.noteFailed
export const clearFailedLogins = phoneLock.clear

// The e-mail sign-in lock, for Medusa's own /auth/{customer,user}/emailpass routes. The bar is higher than the phone
// lock on purpose: the per-IP limit (failedTryLimit / rateLimit in middlewares.ts) already stops one address, so this
// only needs to catch guessing spread across many addresses at the SAME account. Keyed on the e-mail.
const emailLock = makeLoginLock(20, 15 * 60_000, 15 * 60_000)

/**
 * Express middleware for the e-mail sign-in routes: refuse while the account is locked (429), count a wrong password
 * once the answer is known (401), and clear the count on a success. Put it AFTER forgiveEmailCase, so the key matches
 * the account that was really tried. A per-IP limiter still runs first, so one address is stopped long before this.
 */
export function accountLoginLock() {
  return (req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) => {
    const body = req.body as { email?: unknown } | undefined
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : ""
    if (!email) return next()
    const key = `email:${email}`
    if (emailLock.lockedFor(key)) {
      // "Too many attempts" so the storefront and the apps show their existing message (login-template.tsx, desktop)
      res.status(429).json({ message: "Too many attempts on this account. Please wait a few minutes." })
      return
    }
    res.once("finish", () => {
      if (res.statusCode === 401) emailLock.noteFailed(key)
      else if (res.statusCode < 400) emailLock.clear(key)
    })
    next()
  }
}

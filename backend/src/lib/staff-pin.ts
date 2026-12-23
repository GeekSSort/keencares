import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, generateJwtToken, MedusaError, Modules } from "@medusajs/framework/utils"
import { DeviceRefused, TOKEN_HOURS, deviceRow, tokenPayload } from "./devices"
import { kc } from "./kc-service"
import { roleOf } from "./roles"
import { staffColor } from "./staff-color"

// Name + PIN at a till computer (the desktop app's lock screen). The computer is registered once (lib/devices.ts);
// after that each person taps their name and types their PIN, and the computer gets a staff token for THAT person,
// so every sale records who rang it up and a cashier only gets a cashier's rights. The PIN is a short secret that
// only works together with a registered computer's own key, and only a few wrong tries are allowed.
//
// Stored on the login: user.metadata.kc_pin = "s1$<salt>$<scrypt hash>" and kc_pin_at (when it was set).

export const PIN_MIN = 4
export const PIN_MAX = 6
/** Wrong PINs allowed per person per computer before a wait. */
export const PIN_TRIES = 5
export const PIN_WAIT_MS = 15 * 60_000
/** How long a person stays signed in at a computer without typing the PIN again (the app locks itself much sooner when idle). */
export const SHIFT_HOURS = 12

const BN_DIGITS = "০১২৩৪৫৬৭৮৯"
/** Pure: Bangla digits to ASCII, spaces dropped. */
export const pinText = (pin: unknown) => String(pin ?? "").replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d))).replace(/\s+/g, "")

/** Pure: why a PIN may not be used, or null when it is fine. */
export function pinProblem(pin: unknown): string | null {
  const p = pinText(pin)
  if (!/^\d+$/.test(p) || p.length < PIN_MIN || p.length > PIN_MAX) return `A PIN is ${PIN_MIN} to ${PIN_MAX} digits.`
  if (/^(\d)\1+$/.test(p)) return "A PIN of one digit repeated is too easy to guess."
  const up = "01234567890123456789"
  const down = "98765432109876543210"
  if (up.includes(p) || down.includes(p)) return "A PIN of digits in a row (like 1234) is too easy to guess."
  return null
}

/** Pure: what is stored instead of the PIN. */
export function hashPin(pin: string, salt = randomBytes(16)): string {
  const key = scryptSync(pinText(pin), salt, 32, { N: 16384, r: 8, p: 1 })
  return `s1$${salt.toString("base64url")}$${key.toString("base64url")}`
}

/** Pure: does `pin` match what is stored? Same time whatever the answer (for a well-formed record). */
export function pinMatches(pin: unknown, stored: unknown): boolean {
  if (typeof stored !== "string") return false
  const [v, salt, hash] = stored.split("$")
  if (v !== "s1" || !salt || !hash) return false
  const p = pinText(pin)
  if (!/^\d{4,6}$/.test(p)) return false
  const want = Buffer.from(hash, "base64url")
  const got = scryptSync(p, Buffer.from(salt, "base64url"), want.length, { N: 16384, r: 8, p: 1 })
  return got.length === want.length && timingSafeEqual(got, want)
}

/** Pure: a new random PIN that passes pinProblem (for the owner's "Make one"). */
export function newPin(length = 4): string {
  for (;;) {
    const p = Array.from(randomBytes(length), (b) => String(b % 10)).join("")
    if (!pinProblem(p)) return p
  }
}

// ---- the shift ticket: lets a computer renew the person's token without asking for the PIN every two hours ----

/** Pure: a signed ticket for one person at one computer, from `issuedAt` (ms). */
export function shiftTicket(secret: string, deviceId: string, userId: string, issuedAt: number): string {
  const body = `${deviceId}.${userId}.${issuedAt}`
  const mac = createHmac("sha256", secret).update(`kc-shift:${body}`).digest("base64url")
  return `${issuedAt}.${mac}`
}
/** Pure: is `ticket` a valid, unexpired ticket for this person at this computer? */
export function ticketValid(secret: string, deviceId: string, userId: string, ticket: unknown, now = Date.now()): boolean {
  if (typeof ticket !== "string") return false
  const issuedAt = Number(ticket.split(".")[0])
  if (!Number.isFinite(issuedAt) || issuedAt > now + 60_000 || now - issuedAt > SHIFT_HOURS * 3600_000) return false
  const want = Buffer.from(shiftTicket(secret, deviceId, userId, issuedAt))
  const got = Buffer.from(ticket)
  return want.length === got.length && timingSafeEqual(want, got)
}

// ---- wrong tries, per person across every computer (in memory: one server, like the rate limiter) ----

/**
 * Pure: the counter key for a person's wrong PINs. Keyed by the person, NOT the computer: a cashier may register
 * as many till computers as they like (POST /admin/kc/devices), and each must not hand out a fresh set of guesses
 * at someone's PIN. So all wrong tries against one person's PIN share a budget, wherever they are typed.
 */
export const pinTryKey = (_deviceId: string, userId: string) => userId

const misses = new Map<string, { n: number; until: number }>()
/** Pure-ish: the wait left (ms) before this person may try a PIN again. */
export function pinWait(key: string, now = Date.now()): number {
  const m = misses.get(key)
  return m && m.n >= PIN_TRIES && m.until > now ? m.until - now : 0
}
export function pinMissed(key: string, now = Date.now()) {
  const m = misses.get(key)
  const n = m && m.until > now ? m.n + 1 : 1
  misses.set(key, { n, until: now + PIN_WAIT_MS })
  return PIN_TRIES - n
}
export const pinCleared = (key: string) => misses.delete(key)

// ---- the database side ----

type UserRow = { id: string; email: string; first_name?: string | null; last_name?: string | null; metadata?: Record<string, unknown> | null }
const nameOf = (u: UserRow) => [u.first_name, u.last_name].filter(Boolean).join(" ") || u.email.split("@")[0]

/** The people who can sign in at a computer by PIN (only those who have one), for the lock screen. Never the PIN itself. */
export async function pinPeople(container: MedusaContainer, device: { id: unknown; secret: unknown; version?: string | null }) {
  const row = await deviceRow(container, device)
  const users = (await container.resolve(Modules.USER).listUsers({}, { select: ["id", "email", "first_name", "last_name", "metadata"], order: { first_name: "ASC" }, take: 200 })) as unknown as UserRow[]
  const people = users
    .filter((u) => typeof u.metadata?.kc_pin === "string")
    .map((u) => ({ id: u.id, name: nameOf(u), role: u.metadata?.kc_role === "cashier" ? "cashier" : "owner", color: staffColor(u.email) }))
  return { device: { id: row.id, name: row.name }, people, registered_by: row.user_id }
}

async function identityOf(container: MedusaContainer, user: UserRow) {
  const auth = container.resolve(Modules.AUTH)
  const [pi] = await auth.listProviderIdentities({ provider: "emailpass", entity_id: user.email } as any, { take: 1 })
  const identity = pi ? await auth.retrieveAuthIdentity((pi as any).auth_identity_id).catch(() => null) : null
  return identity && (identity.app_metadata as any)?.user_id === user.id ? identity : null
}

export class PinRefused extends Error {
  constructor(message: string, readonly code: "wrong_pin" | "wait" | "no_pin" | "no_person" | "expired", readonly left?: number) {
    super(message)
  }
}

/**
 * A person at a registered computer: with their PIN (`pin`) or, later in the same shift, the ticket the PIN gave
 * (`ticket`). Returns a staff token for that person, the same shape as a password sign-in, plus a fresh ticket.
 */
export async function personToken(container: MedusaContainer, a: { id: unknown; secret: unknown; version?: string | null; user_id: string; pin?: unknown; ticket?: unknown }) {
  const row = await deviceRow(container, a)
  const { http } = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig
  const secret = http.jwtSecret as string
  const [user] = (await container.resolve(Modules.USER).listUsers({ id: a.user_id }, { select: ["id", "email", "first_name", "last_name", "metadata"], take: 1 })) as unknown as UserRow[]
  if (!user) throw new PinRefused("This person can no longer sign in here. Ask the owner.", "no_person")

  const key = pinTryKey(row.id, user.id)
  let issuedAt = Date.now()
  if (a.ticket !== undefined && a.pin === undefined) {
    if (!ticketValid(secret, row.id, user.id, a.ticket) || typeof user.metadata?.kc_pin !== "string") throw new PinRefused("Type your PIN again.", "expired")
    issuedAt = Number(String(a.ticket).split(".")[0])
  } else {
    if (typeof user.metadata?.kc_pin !== "string") throw new PinRefused("This person has no PIN yet. Ask the owner to set one in Shop settings, Staff.", "no_pin")
    const wait = pinWait(key)
    if (wait) throw new PinRefused(`Too many wrong PINs. Try again in ${Math.ceil(wait / 60_000)} minutes, or ask the owner.`, "wait")
    if (!pinMatches(a.pin, user.metadata.kc_pin)) {
      const left = pinMissed(key)
      throw new PinRefused(left > 0 ? `Wrong PIN. ${left} ${left === 1 ? "try" : "tries"} left.` : `Too many wrong PINs. Try again in ${PIN_WAIT_MS / 60_000} minutes, or ask the owner.`, left > 0 ? "wrong_pin" : "wait", left)
    }
    pinCleared(key)
  }
  const identity = await identityOf(container, user)
  if (!identity) throw new PinRefused("This person's login cannot sign in. Ask the owner.", "no_person")
  const token = generateJwtToken(tokenPayload({ id: row.id, user_id: user.id, auth_identity_id: identity.id }), { secret, expiresIn: `${TOKEN_HOURS}h`, jwtOptions: http.jwtOptions })
  await kc(container).updateDevices({ id: row.id, last_seen_at: new Date(), app_version: a.version ?? row.app_version })
  return {
    token,
    expires_in: TOKEN_HOURS * 3600,
    ticket: shiftTicket(secret, row.id, user.id, issuedAt),
    device: { id: row.id, name: row.name },
    user: { id: user.id, email: user.email, name: nameOf(user), role: await roleOf(container, user.id), color: staffColor(user.email) },
  }
}

/** The owner sets (or makes) a person's PIN. Returns the PIN only when it was made here, to be read out once. */
export async function setPin(container: MedusaContainer, userId: string, pin?: string | null) {
  const made = !pin
  const value = pin ? pinText(pin) : newPin()
  const problem = pinProblem(value)
  if (problem) throw new MedusaError(MedusaError.Types.INVALID_DATA, problem)
  const users = container.resolve(Modules.USER)
  const user = (await users.retrieveUser(userId, { select: ["id", "email", "metadata"] })) as unknown as UserRow
  await users.updateUsers({ id: user.id, metadata: { ...(user.metadata || {}), kc_pin: hashPin(value), kc_pin_at: new Date().toISOString() } } as any)
  return { email: user.email, pin: made ? value : null }
}

export async function removePin(container: MedusaContainer, userId: string) {
  const users = container.resolve(Modules.USER)
  const user = (await users.retrieveUser(userId, { select: ["id", "email", "metadata"] })) as unknown as UserRow
  // Medusa merges metadata and deletes a key only when it is set to an empty string
  await users.updateUsers({ id: user.id, metadata: { ...(user.metadata || {}), kc_pin: "", kc_pin_at: "" } } as any)
  return { email: user.email }
}

/** A person sets their own PIN at a registered computer, proving who they are with their e-mail and password. */
export async function setOwnPin(container: MedusaContainer, a: { id: unknown; secret: unknown; version?: string | null; email: string; password: string; pin: string }) {
  await deviceRow(container, a)
  const problem = pinProblem(a.pin)
  if (problem) throw new PinRefused(problem, "wrong_pin")
  const auth = container.resolve(Modules.AUTH)
  const email = a.email.trim().toLowerCase()
  const r = await auth.authenticate("emailpass", { body: { email, password: a.password } } as any).catch(() => ({ success: false }) as any)
  const userId = r?.success ? (r.authIdentity?.app_metadata as any)?.user_id : null
  if (!userId) throw new PinRefused("The e-mail or password is wrong.", "no_person")
  await setPin(container, userId, a.pin)
  return { user_id: userId as string }
}

export { DeviceRefused }

import { createHash, randomBytes, timingSafeEqual } from "node:crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, generateJwtToken, MedusaError, Modules } from "@medusajs/framework/utils"
import { kc } from "./kc-service"
import { roleOf } from "./roles"
import { staffColor } from "./staff-color"

// Till computers (the desktop app). A staff login registers a computer once (POST /admin/kc/devices) and gets
// a secret back, shown to the app only. From then on the app asks POST /kc/device/token with its id and secret
// and gets an ordinary staff token for that login, valid TOKEN_HOURS. So a till computer keeps working without
// anyone typing a password each morning, and the owner can switch one computer off without touching the login.

export const TOKEN_HOURS = 2
/** The oldest desktop app the server still serves; an older one is asked to update first. */
export const MIN_DESKTOP_VERSION = process.env.KC_DESKTOP_MIN_VERSION || "1.0.0"

/** Pure: a new secret (256 bits, URL-safe). */
export const newSecret = () => randomBytes(32).toString("base64url")
/** Pure: what is stored instead of the secret. */
export const hashSecret = (secret: string) => createHash("sha256").update(secret, "utf8").digest("hex")

/** Pure: does `secret` match the stored hash? Same time whatever the answer. */
export function secretMatches(secret: unknown, storedHash: string): boolean {
  if (typeof secret !== "string" || secret.length < 20 || secret.length > 200) return false
  const a = Buffer.from(hashSecret(secret), "hex")
  const b = Buffer.from(storedHash, "hex")
  return a.length === b.length && timingSafeEqual(a, b)
}

/** Pure: is version `a` older than `b`? Plain numbers "1.2.3"; anything unreadable counts as older. */
export function versionBelow(a: string | null | undefined, b: string): boolean {
  const parse = (v: string) => v.split("-")[0].split(".").map((n) => Number(n))
  if (!a || !/^\d+(\.\d+){0,2}(-.*)?$/.test(a)) return true
  const x = parse(a)
  const y = parse(b)
  for (let i = 0; i < 3; i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0)
    if (d !== 0) return d < 0
  }
  return false
}

/** Pure: the token's contents, the same shape Medusa gives a staff login that signed in with e-mail and password. */
export function tokenPayload(d: { id: string; user_id: string; auth_identity_id: string }) {
  return {
    actor_id: d.user_id,
    actor_type: "user",
    auth_identity_id: d.auth_identity_id,
    auth_provider: "emailpass",
    mfa_enabled: false,
    mfa_challenge_completed_at: null,
    app_metadata: { user_id: d.user_id },
    user_metadata: {},
    kc_device: d.id,
  }
}

/** Pure: a computer's name as stored (trimmed, one line, at most 60 characters). */
export function cleanName(name: unknown): string {
  const n = String(name ?? "").replace(/\s+/g, " ").trim().slice(0, 60)
  return n || "Till computer"
}

export async function registerDevice(container: MedusaContainer, a: { userId: string; authIdentityId: string; name: unknown; version?: string | null }) {
  if (!a.userId || !a.authIdentityId) throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Sign in first.")
  const secret = newSecret()
  const row = await kc(container).createDevices({
    name: cleanName(a.name),
    user_id: a.userId,
    auth_identity_id: a.authIdentityId,
    secret_hash: hashSecret(secret),
    app_version: a.version ?? null,
    last_seen_at: new Date(),
  })
  return { id: row.id as string, secret }
}

export class DeviceRefused extends Error {
  constructor(message: string, readonly code: "unknown" | "revoked" | "login_gone" | "too_old") {
    super(message)
  }
}

/** A registered, switched-on computer from its id and secret (and a new enough app). Throws DeviceRefused. */
export async function deviceRow(container: MedusaContainer, a: { id: unknown; secret: unknown; version?: string | null }) {
  const id = typeof a.id === "string" ? a.id : ""
  const [row] = id ? await kc(container).listDevices({ id }, { take: 1 }) : []
  // a wrong id and a wrong secret get the same answer, so the id cannot be guessed first
  if (!row || !secretMatches(a.secret, row.secret_hash)) throw new DeviceRefused("This computer is not registered with the shop. Set it up again.", "unknown")
  if (row.revoked_at) throw new DeviceRefused("The owner switched this computer off. Ask the owner to switch it on again.", "revoked")
  if (versionBelow(a.version, MIN_DESKTOP_VERSION)) throw new DeviceRefused(`This app is too old (${a.version || "unknown"}). Update it to ${MIN_DESKTOP_VERSION} or newer.`, "too_old")
  return row as { id: string; name: string; user_id: string; auth_identity_id: string; app_version: string | null }
}

/** Swaps a computer's secret for a staff token. Throws DeviceRefused with a sentence the till can show. */
export async function deviceToken(container: MedusaContainer, a: { id: unknown; secret: unknown; version?: string | null }) {
  const row = await deviceRow(container, a)
  const users = container.resolve(Modules.USER)
  const [user] = await users.listUsers({ id: row.user_id }, { take: 1 })
  if (!user) throw new DeviceRefused("The login this computer used was removed. Set it up again with another login.", "login_gone")
  const auth = container.resolve(Modules.AUTH)
  const identity = await auth.retrieveAuthIdentity(row.auth_identity_id).catch(() => null)
  if (!identity || (identity.app_metadata as any)?.user_id !== row.user_id) throw new DeviceRefused("The login this computer used was removed. Set it up again with another login.", "login_gone")

  const { http } = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE).projectConfig
  const token = generateJwtToken(tokenPayload(row), { secret: http.jwtSecret as string, expiresIn: `${TOKEN_HOURS}h`, jwtOptions: http.jwtOptions })
  await kc(container).updateDevices({ id: row.id, last_seen_at: new Date(), app_version: a.version ?? row.app_version })
  return {
    token,
    expires_in: TOKEN_HOURS * 3600,
    device: { id: row.id, name: row.name },
    user: { id: user.id, email: user.email, name: [user.first_name, user.last_name].filter(Boolean).join(" ") || user.email, role: await roleOf(container, user.id), color: staffColor(user.email) },
    min_version: MIN_DESKTOP_VERSION,
  }
}

export async function listDevices(container: MedusaContainer) {
  const rows = await kc(container).listDevices({}, { order: { created_at: "DESC" }, take: 200 })
  const ids = [...new Set(rows.map((r) => r.user_id))]
  const users = ids.length ? await container.resolve(Modules.USER).listUsers({ id: ids }, { take: ids.length }) : []
  const who = new Map(users.map((u) => [u.id, u.email]))
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    login: who.get(r.user_id) ?? null,
    app_version: r.app_version,
    last_seen_at: r.last_seen_at,
    created_at: r.created_at,
    on: !r.revoked_at,
  }))
}

export async function changeDevice(container: MedusaContainer, id: string, change: { name?: unknown; on?: boolean }) {
  const [row] = await kc(container).listDevices({ id }, { take: 1 })
  if (!row) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No such computer.")
  const patch: Record<string, unknown> = { id }
  if (change.name !== undefined) patch.name = cleanName(change.name)
  if (change.on !== undefined) patch.revoked_at = change.on ? null : new Date()
  await kc(container).updateDevices(patch as any)
  forgetDevice(id)
  return { before: row, name: (patch.name as string) ?? row.name }
}

// A token handed out before a computer was switched off would otherwise work until it runs out (TOKEN_HOURS):
// every admin request made with a computer's token checks the computer is still on (remembered a minute).
const onCache = new Map<string, { on: boolean; at: number }>()
async function deviceOn(container: MedusaContainer, id: string): Promise<boolean> {
  const hit = onCache.get(id)
  if (hit && Date.now() - hit.at < 60_000) return hit.on
  const [row] = await kc(container).listDevices({ id }, { take: 1 }).catch(() => [] as any[])
  const on = !!row && !row.revoked_at
  onCache.set(id, { on, at: Date.now() })
  return on
}
export const forgetDevice = (id: string) => onCache.delete(id)

export async function deviceGuard(req: any, res: any, next: () => void) {
  const id = req.auth_context?.kc_device
  if (typeof id !== "string") return next()
  if (await deviceOn(req.scope, id)) return next()
  res.status(401).json({ type: "device_refused", code: "revoked", message: "The owner switched this computer off. Ask the owner to switch it on again." })
}

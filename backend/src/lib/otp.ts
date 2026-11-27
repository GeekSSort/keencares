import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, generateJwtToken, Modules } from "@medusajs/framework/utils"
import crypto from "crypto"
import { env } from "./urls"
import { sha256 } from "./tokens"
import { kc } from "./kc-service"

export const OTP_TTL_MIN = 5
export const hashCode = (phone: string, code: string) => sha256(`${phone}:${code}:${env("COOKIE_SECRET", "supersecret")}`)
export const newCode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, "0")

/** Placeholder email for phone-only customers (".invalid" can never receive mail). */
export const phoneEmail = (phone: string) => `${phone}@phone.invalid`

/**
 * Finds the customer for this phone number, or creates one. A guest from an earlier
 * phone-only checkout is upgraded, so their past orders show up in the account.
 */
export async function customerForPhone(container: MedusaContainer, phone: string, name?: string): Promise<{ customer: any; created: boolean }> {
  const customers = container.resolve(Modules.CUSTOMER)
  const variants = [phone, "+88" + phone, "88" + phone]
  const [registered] = await customers.listCustomers({ phone: variants, has_account: true } as any, { take: 1 })
  if (registered) return { customer: registered, created: false }
  const [byEmail] = await customers.listCustomers({ email: phoneEmail(phone), has_account: true } as any, { take: 1 })
  if (byEmail) return { customer: byEmail, created: false }

  const [first, ...rest] = (name || "").trim().split(/\s+/).filter(Boolean)
  const [guest] = await customers.listCustomers({ email: phoneEmail(phone), has_account: false } as any, { take: 1 })
  if (guest) {
    const updated = await customers.updateCustomers(guest.id, {
      has_account: true,
      phone,
      ...(first ? { first_name: first, last_name: rest.join(" ") } : {}),
    } as any)
    return { customer: updated, created: true }
  }
  const created = await customers.createCustomers({
    email: phoneEmail(phone),
    phone,
    first_name: first || null,
    last_name: rest.join(" ") || null,
    has_account: true,
  } as any)
  return { customer: created, created: true }
}

// ---------- passwords (scrypt, stored on the phone identity) ----------
export function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString("hex")
  const hash = crypto.scryptSync(password, salt, 64).toString("hex")
  return `scrypt$${salt}$${hash}`
}
export function checkPassword(password: string, stored?: string | null) {
  if (!stored?.startsWith("scrypt$")) return false
  const [, salt, hash] = stored.split("$")
  if (!salt || !hash) return false // a malformed stored value is a wrong password, never an error
  const a = Buffer.from(hash, "hex")
  const b = crypto.scryptSync(password, salt, 64)
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export async function phoneIdentity(container: MedusaContainer, phone: string) {
  const auth = container.resolve(Modules.AUTH)
  const [pi] = await auth.listProviderIdentities({ provider: "phone-otp", entity_id: phone } as any, { take: 1 })
  return pi as any
}

export async function setPassword(container: MedusaContainer, phone: string, password: string) {
  const auth = container.resolve(Modules.AUTH)
  const pi = await phoneIdentity(container, phone)
  if (!pi) throw new Error("No account for this number")
  // Mark when credentials changed FIRST, so tokens issued earlier stop working (lib/session-guard.ts), and let a failure here fail the reset: every
  // step used to swallow its error (`.catch(() => null)`, `.catch(() => {})`), so a lookup that failed left the password changed and the old
  // sessions (a stolen login, 7 days) still working, with nothing to say so. If the password write then fails, the old sessions are signed out for
  // nothing and the customer tries again, which is the safe way round.
  const identity = await auth.retrieveAuthIdentity(pi.auth_identity_id)
  const customerId = identity?.app_metadata?.customer_id as string | undefined
  if (customerId) {
    const customers = container.resolve(Modules.CUSTOMER)
    const current = await customers.retrieveCustomer(customerId)
    await customers.updateCustomers(customerId, { metadata: { ...(current?.metadata || {}), kc_pw_changed_at: Math.floor(Date.now() / 1000) } })
  }
  await auth.updateProviderIdentities({ id: pi.id, provider_metadata: { ...(pi.provider_metadata || {}), password_hash: hashPassword(password) } } as any)
}

/** Checks a 6-digit SMS code (max 5 tries, 5-minute life). Returns an error message or null. */
export async function checkOtp(container: MedusaContainer, phone: string, rawCode: string): Promise<string | null> {
  const code = String(rawCode || "").replace(/\D/g, "")
  if (code.length !== 6) return "Enter the 6-digit code"
  const [otp] = (await recentCodes(container, phone, 15 * 60_000)) as any[]
  const service = kc(container)
  if (!otp || otp.used_at || new Date(otp.expires_at) < new Date()) return "This code has expired. Ask for a new one."
  if (otp.attempts >= 5) return "Too many wrong tries. Ask for a new code."
  if (otp.code_hash !== hashCode(phone, code)) {
    await service.updateOtpCodes({ id: otp.id, attempts: otp.attempts + 1 })
    return `Wrong code. ${4 - otp.attempts} tries left.`
  }
  await service.updateOtpCodes({ id: otp.id, used_at: new Date() })
  return null
}

/** Auth identity for provider "phone-otp", linked to the customer — then a normal Medusa customer JWT. */
export async function tokenForCustomer(container: MedusaContainer, phone: string, customerId: string) {
  const auth = container.resolve(Modules.AUTH)
  const existing = await phoneIdentity(container, phone)
  let identityId = existing?.auth_identity_id as string | undefined
  if (!identityId) {
    const identity: any = await auth.createAuthIdentities({
      provider_identities: [{ provider: "phone-otp", entity_id: phone }],
      app_metadata: { customer_id: customerId },
    } as any)
    identityId = identity.id as string
  } else {
    const identity = await auth.retrieveAuthIdentity(identityId)
    if (identity.app_metadata?.customer_id !== customerId) {
      await auth.updateAuthIdentities({ id: identityId, app_metadata: { ...(identity.app_metadata || {}), customer_id: customerId } } as any)
    }
  }
  const config = container.resolve(ContainerRegistrationKeys.CONFIG_MODULE) as any
  const http = config.projectConfig.http
  return generateJwtToken(
    {
      actor_id: customerId,
      actor_type: "customer",
      auth_identity_id: identityId,
      auth_provider: "phone-otp",
      app_metadata: { customer_id: customerId },
      user_metadata: {},
    },
    { secret: http.jwtSecret, expiresIn: http.jwtExpiresIn || "7d", jwtOptions: http.jwtOptions }
  )
}

export async function recentCodes(container: MedusaContainer, phone: string, sinceMs: number) {
  const since = new Date(Date.now() - sinceMs)
  return kc(container).listOtpCodes({ phone, created_at: { $gte: since } } as any, { order: { created_at: "DESC" }, take: 20 })
}

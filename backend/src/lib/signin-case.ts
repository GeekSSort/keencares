import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

/**
 * A phone keyboard capitalises the first letter of an e-mail, and people type their address as they like. Accounts are made in small
 * letters, but Medusa compares the sign-in e-mail exactly, so the right password was refused as "wrong email or password" (customers,
 * and staff added on Shop settings). When no account is spelt exactly as typed, sign in with the small-letter spelling. An old account
 * that was made with capitals is still found as typed. Sign-in only: registering is left alone.
 */
export const signInSpelling = (typed: string, existsAsTyped: boolean) => (existsAsTyped ? typed : typed.trim().toLowerCase())

/**
 * Accounts are made in small letters everywhere else, but Medusa's emailpass provider takes the e-mail exactly as sent at
 * **register**, so `John@x.com` and `john@x.com` would make two separate accounts (and a probe could tell a registered address from a
 * free one by the case). Lower-case the e-mail as it comes in, so one address is one account. Sign-in is handled by `forgiveEmailCase`.
 */
export function canonicalizeEmail(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  const body = req.body as { email?: unknown } | undefined
  if (body && typeof body.email === "string") body.email = body.email.trim().toLowerCase()
  next()
}

export async function forgiveEmailCase(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  const body = req.body as { email?: unknown } | undefined
  const typed = typeof body?.email === "string" ? body.email : ""
  const signingIn = /\/emailpass\/?$/.test(req.originalUrl.split("?")[0])
  if (signingIn && body && typed && typed !== typed.trim().toLowerCase()) {
    try {
      const [exact] = await req.scope.resolve(Modules.AUTH).listProviderIdentities({ provider: "emailpass", entity_id: typed } as any, { take: 1 })
      body.email = signInSpelling(typed, !!exact)
    } catch {
      // a lookup that fails leaves the sign-in exactly as it was typed
    }
  }
  next()
}

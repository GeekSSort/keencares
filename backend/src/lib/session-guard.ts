import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"

// Customer login tokens are stateless 7-day JWTs (lib/otp.ts), so a password reset can't revoke them on its
// own. setPassword() stamps customer.metadata.kc_pw_changed_at; this guard refuses a token issued before that
// moment, so resetting the password logs every older session out.
//
// The grace margin covers the register/reset flows, which issue the token and stamp the time within the same
// second or two (in either order): a freshly issued token is never rejected, while a stolen token is hours or
// days old, so the margin costs nothing. Anything unknown (no iat, no stamp) fails OPEN — never lock a user out.
const GRACE_SECONDS = 30

/** Pure, so it is unit-tested: is this token older than the account's last password change? */
export function tokenRevoked(iat: number | null | undefined, pwChangedAt: number | null | undefined): boolean {
  if (!iat || !pwChangedAt) return false
  return iat < pwChangedAt - GRACE_SECONDS
}

/** The token's "issued at" (seconds), from the verified auth context or, failing that, the raw bearer token. */
function issuedAt(req: MedusaRequest): number | null {
  const ctx = (req as any).auth_context?.iat
  if (typeof ctx === "number") return ctx
  const header = String(req.headers.authorization || "")
  const payload = (header.startsWith("Bearer ") ? header.slice(7) : "").split(".")[1]
  if (!payload) return null
  try {
    const json = JSON.parse(Buffer.from(payload, "base64url").toString())
    return typeof json.iat === "number" ? json.iat : null
  } catch {
    return null
  }
}

/** Rejects a signed-in customer's token that predates their last password change. Guests/other actors pass through. */
export async function freshSession(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const actor = (req as any).auth_context
  if (actor?.actor_type !== "customer" || !actor.actor_id) return next()
  try {
    const customer = await req.scope.resolve(Modules.CUSTOMER).retrieveCustomer(actor.actor_id)
    const pwChangedAt = Number((customer?.metadata as any)?.kc_pw_changed_at) || null
    if (tokenRevoked(issuedAt(req), pwChangedAt)) {
      return res.status(401).json({ message: "Your password was changed. Please sign in again." })
    }
  } catch {
    // a lookup failure must never lock a legitimate customer out
  }
  next()
}

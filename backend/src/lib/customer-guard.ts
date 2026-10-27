import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * A customer may not change their own phone or e-mail through Medusa's /store/customers/me. Both are identity
 * keys here: loyalty points are kept against the phone, and customerForPhone() matches an account by phone and
 * by the `<phone>@phone.invalid` e-mail. If a customer could set either freely they could read and spend another
 * number's points, and make that number's next SMS sign-in land in their account. The phone is changed only
 * through an OTP-verified flow; the e-mail is the shop's own placeholder and is not a customer field here.
 */
export function blockIdentityEdits(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const body = (req.body || {}) as Record<string, unknown>
  if ("phone" in body || "email" in body) {
    return res.status(400).json({ message: "Your mobile number is changed by signing in with an SMS code, not here." })
  }
  next()
}

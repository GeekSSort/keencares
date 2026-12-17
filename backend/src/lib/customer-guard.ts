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

/**
 * Sign-up. `POST /store/customers` takes a `phone` straight into `customer.phone`, but nobody has proved the number is theirs (no SMS code),
 * and loyalty points, the "verified buyer" badge and `customerForPhone()` all treat `customer.phone` as verified. Anyone could register with a
 * victim's number, then read and spend the victim's points. So the number typed at sign-up is moved to `metadata.kc_phone_unverified` (still
 * there for the shop to see) and `customer.phone` is only ever set by the SMS-code flow. Pure, so it is unit-tested.
 */
export function scrubSignupBody<T>(body: T): T {
  if (!body || typeof body !== "object" || !("phone" in (body as object))) return body
  const { phone, ...rest } = body as Record<string, unknown>
  const typed = typeof phone === "string" ? phone.trim().slice(0, 32) : ""
  const meta = rest.metadata && typeof rest.metadata === "object" ? (rest.metadata as Record<string, unknown>) : {}
  return { ...rest, metadata: { ...meta, ...(typed ? { kc_phone_unverified: typed } : {}) } } as T
}

/** Applies `scrubSignupBody` to the request body and, when Medusa has already validated it, to the validated copy the route reads. */
export function unverifiedSignupPhone(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  req.body = scrubSignupBody(req.body)
  const r = req as unknown as { validatedBody?: unknown }
  if (r.validatedBody) r.validatedBody = scrubSignupBody(r.validatedBody)
  next()
}

/** The shop's password rule, the same one `/store/phone-auth/register` and `/reset` apply. */
export const MIN_PASSWORD = 6
/** Above this a password is refused before Medusa hashes it (scrypt), so a huge one cannot make the server work for nothing. */
export const MAX_PASSWORD = 256

/** Why a password is refused, or null when it is fine. Pure, so it is unit-tested. */
export function passwordProblem(password: unknown): string | null {
  if (typeof password !== "string" || password.length < MIN_PASSWORD) return `Password must be at least ${MIN_PASSWORD} characters`
  if (password.length > MAX_PASSWORD) return `Password must be at most ${MAX_PASSWORD} characters`
  return null
}

/**
 * E-mail sign-up. The register form asks for 6 characters, but only in the browser: Medusa's emailpass provider takes any string,
 * so a direct call to `/auth/customer/emailpass/register` could make an account with a one-letter password. Refuse it here.
 */
export function requirePassword(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const problem = passwordProblem((req.body as { password?: unknown } | undefined)?.password)
  if (problem) return res.status(400).json({ message: problem })
  next()
}

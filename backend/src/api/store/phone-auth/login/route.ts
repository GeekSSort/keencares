import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { normalizeBdPhone } from "../../../../lib/phone"
import { checkPassword, phoneIdentity, tokenForCustomer } from "../../../../lib/otp"
import { clearFailedLogins, loginLockedFor, noteFailedLogin } from "../../../../lib/login-guard"

/** POST /store/phone-auth/login { phone, password } -> { token } */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b = (req.body || {}) as { phone?: string; password?: string }
  const phone = normalizeBdPhone(b.phone)
  const fail = () => res.status(401).json({ message: "Wrong mobile number or password" })
  if (!phone || !b.password) return fail()
  // per-phone lock, so the password can't be guessed over and over even if the per-IP limit is dodged
  const locked = loginLockedFor(phone)
  if (locked) return res.status(429).json({ message: "Too many wrong tries. Please wait a few minutes, or sign in with an SMS code.", retry_in: Math.ceil(locked / 1000) })
  const pi = await phoneIdentity(req.scope, phone)
  if (!pi?.provider_metadata?.password_hash) {
    // account made with SMS codes only (or no account yet)
    return res.status(401).json({ message: pi ? "This account has no password yet. Sign in with an SMS code, then set one." : "No account with this number. Choose Create account to make one.", code: pi ? "no_password" : "no_account" })
  }
  if (!checkPassword(b.password, pi.provider_metadata.password_hash)) {
    noteFailedLogin(phone)
    return fail()
  }
  const auth = req.scope.resolve(Modules.AUTH)
  const identity = await auth.retrieveAuthIdentity(pi.auth_identity_id)
  const customerId = identity.app_metadata?.customer_id as string | undefined
  if (!customerId) return fail()
  clearFailedLogins(phone)
  res.json({ token: await tokenForCustomer(req.scope, phone, customerId) })
}

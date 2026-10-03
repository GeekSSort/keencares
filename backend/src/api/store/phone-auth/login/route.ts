import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { normalizeBdPhone } from "../../../../lib/bd"
import { checkPassword, phoneIdentity, tokenForCustomer } from "../../../../lib/otp"

/** POST /store/phone-auth/login { phone, password } -> { token } */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b = (req.body || {}) as { phone?: string; password?: string }
  const phone = normalizeBdPhone(b.phone)
  const fail = () => res.status(401).json({ message: "Wrong mobile number or password" })
  if (!phone || !b.password) return fail()
  const pi = await phoneIdentity(req.scope, phone)
  if (!pi?.provider_metadata?.password_hash) {
    // account made with SMS codes only (or no account yet)
    return res.status(401).json({ message: pi ? "This account has no password yet. Sign in with an SMS code, then set one." : "No account with this number. Choose Create account to make one.", code: pi ? "no_password" : "no_account" })
  }
  if (!checkPassword(b.password, pi.provider_metadata.password_hash)) return fail()
  const auth = req.scope.resolve(Modules.AUTH)
  const identity = await auth.retrieveAuthIdentity(pi.auth_identity_id)
  const customerId = identity.app_metadata?.customer_id as string | undefined
  if (!customerId) return fail()
  res.json({ token: await tokenForCustomer(req.scope, phone, customerId) })
}

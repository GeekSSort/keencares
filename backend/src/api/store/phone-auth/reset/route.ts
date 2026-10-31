import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { normalizeBdPhone } from "../../../../lib/phone"
import { checkOtp, customerForPhone, setPassword, tokenForCustomer } from "../../../../lib/otp"

/** POST /store/phone-auth/reset { phone, code, password } — forgot password (or set one on an SMS-only account). */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b = (req.body || {}) as { phone?: string; code?: string; password?: string }
  const phone = normalizeBdPhone(b.phone)
  if (!phone) return res.status(400).json({ message: "Enter a valid mobile number" })
  if (!b.password || b.password.length < 6) return res.status(400).json({ message: "Password must be at least 6 characters" })
  const err = await checkOtp(req.scope, phone, b.code || "")
  if (err) return res.status(400).json({ message: err })
  const { customer } = await customerForPhone(req.scope, phone)
  const token = await tokenForCustomer(req.scope, phone, customer.id)
  await setPassword(req.scope, phone, b.password)
  res.json({ token })
}

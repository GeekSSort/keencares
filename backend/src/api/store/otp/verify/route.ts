import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { normalizeBdPhone } from "../../../../lib/phone"
import { checkOtp, customerForPhone, tokenForCustomer } from "../../../../lib/otp"

/** POST /store/otp/verify { phone, code, name? } -> { token, created } — sign in with an SMS code. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b = (req.body || {}) as { phone?: string; code?: string; name?: string }
  const phone = normalizeBdPhone(b.phone)
  if (!phone) return res.status(400).json({ message: "Enter a valid mobile number" })
  const err = await checkOtp(req.scope, phone, b.code || "")
  if (err) return res.status(400).json({ message: err })
  const { customer, created } = await customerForPhone(req.scope, phone, b.name)
  const token = await tokenForCustomer(req.scope, phone, customer.id)
  res.json({ token, created, needs_name: !customer.first_name })
}

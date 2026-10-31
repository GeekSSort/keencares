import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { normalizeBdPhone } from "../../../../lib/phone"
import { sendEmail, welcomeEmail } from "../../../../lib/emails"
import { checkOtp, customerForPhone, phoneIdentity, setPassword, tokenForCustomer } from "../../../../lib/otp"

/** POST /store/phone-auth/register { phone, code, password, name, email? } — phone confirmed by SMS code. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b = (req.body || {}) as { phone?: string; code?: string; password?: string; name?: string; email?: string }
  const phone = normalizeBdPhone(b.phone)
  if (!phone) return res.status(400).json({ message: "Enter a valid mobile number" })
  if (!b.name || b.name.trim().length < 2) return res.status(400).json({ message: "Enter your name" })
  if (!b.password || b.password.length < 6) return res.status(400).json({ message: "Password must be at least 6 characters" })
  const email = (b.email || "").trim().toLowerCase()
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: "That email doesn't look right" })
  const existing = await phoneIdentity(req.scope, phone)
  if (existing?.provider_metadata?.password_hash) return res.status(409).json({ message: "An account with this number already exists. Please sign in." })

  const err = await checkOtp(req.scope, phone, b.code || "")
  if (err) return res.status(400).json({ message: err })

  const { customer } = await customerForPhone(req.scope, phone, b.name)
  const customers = req.scope.resolve(Modules.CUSTOMER)
  const [first, ...rest] = b.name.trim().split(/\s+/)
  const patch: Record<string, any> = { first_name: first, last_name: rest.join(" "), phone }
  if (email) {
    const [taken] = await customers.listCustomers({ email, has_account: true } as any, { take: 1 })
    if (!taken || taken.id === customer.id) patch.email = email
  }
  await customers.updateCustomers(customer.id, patch)
  const token = await tokenForCustomer(req.scope, phone, customer.id) // creates the phone identity
  await setPassword(req.scope, phone, b.password)
  if (patch.email) await sendEmail(req.scope, patch.email, welcomeEmail({ first_name: first }), "welcome")
  res.json({ token })
}

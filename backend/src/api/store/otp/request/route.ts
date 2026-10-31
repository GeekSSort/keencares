import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { normalizeBdPhone } from "../../../../lib/phone"
import { SMS } from "../../../../lib/sms-texts"
import { hashCode, newCode, OTP_TTL_MIN, recentCodes } from "../../../../lib/otp"
import { kc } from "../../../../lib/kc-service"
import { sendSms } from "../../../../lib/sms"

/** POST /store/otp/request { phone } — texts a 6-digit login code. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const phone = normalizeBdPhone((req.body as any)?.phone)
  if (!phone) return res.status(400).json({ message: "Enter a valid mobile number (01XXXXXXXXX)" })
  const recent = await recentCodes(req.scope, phone, 60 * 60_000)
  const last = recent[0] as any
  if (last && Date.now() - new Date(last.created_at).getTime() < 55_000) {
    return res.status(429).json({ message: "Please wait a minute before asking for a new code", retry_in: 60 })
  }
  if (recent.length >= 5) return res.status(429).json({ message: "Too many codes requested. Try again in an hour." })

  const code = newCode()
  await kc(req.scope).createOtpCodes({ phone, code_hash: hashCode(phone, code), expires_at: new Date(Date.now() + OTP_TTL_MIN * 60_000) })
  const sent = await sendSms(req.scope, phone, SMS.otp(code), "otp")
  if (!sent) return res.status(502).json({ message: "We couldn't send the SMS. Please try again." })
  if (process.env.NODE_ENV !== "production") req.scope.resolve(ContainerRegistrationKeys.LOGGER).info(`[otp:dev] ${phone} -> ${code}`)
  res.json({ ok: true, expires_in: OTP_TTL_MIN * 60, retry_in: 60 })
}

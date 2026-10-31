import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { dhakaDay } from "./dates"
import { normalizeBdPhone } from "./phone"
import { TG, tellOwner } from "./telegram"

// ponytail: global per-day SMS cap, in-memory. A runaway loop can't drain the gateway balance; the owner is
// told once when it trips. Per-process (one VPS); resets at Dhaka midnight. Raise SMS_DAILY_CAP if genuine.
const DAILY_CAP = Number(process.env.SMS_DAILY_CAP) || 1000
let capDay = ""
let sentToday = 0
let capAlerted = false

/** Send one SMS. Never throws: a failed SMS must not break an order. */
export async function sendSms(container: MedusaContainer, to: string | null | undefined, text: string, template = "custom") {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const phone = normalizeBdPhone(to)
  if (!phone) {
    logger.warn(`[sms] skipped, invalid phone: ${to}`)
    return false
  }
  const today = dhakaDay(new Date())
  if (today !== capDay) { capDay = today; sentToday = 0; capAlerted = false }
  if (sentToday >= DAILY_CAP) {
    logger.error(`[sms] daily cap ${DAILY_CAP} reached — skipping ${template} to ${phone}`)
    if (!capAlerted) { capAlerted = true; tellOwner(TG.smsCapHit(DAILY_CAP)).catch(() => {}) }
    return false
  }
  try {
    const notification = container.resolve(Modules.NOTIFICATION)
    await notification.createNotifications({ to: phone, channel: "sms", template, data: { text } })
    sentToday++
    return true
  } catch (e: any) {
    logger.error(`[sms] ${template} to ${phone} failed: ${e.message}`)
    return false
  }
}

import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { normalizeBdPhone } from "./bd"

/** Send one SMS. Never throws: a failed SMS must not break an order. */
export async function sendSms(container: MedusaContainer, to: string | null | undefined, text: string, template = "custom") {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const phone = normalizeBdPhone(to)
  if (!phone) {
    logger.warn(`[sms] skipped, invalid phone: ${to}`)
    return false
  }
  try {
    const notification = container.resolve(Modules.NOTIFICATION)
    await notification.createNotifications({ to: phone, channel: "sms", template, data: { text } })
    return true
  } catch (e: any) {
    logger.error(`[sms] ${template} to ${phone} failed: ${e.message}`)
    return false
  }
}

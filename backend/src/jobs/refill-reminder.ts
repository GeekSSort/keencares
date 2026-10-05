import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { autoRemind } from "../lib/crm"

/**
 * Once a day (11 am in Dhaka): a text to each customer whose product is about to run out, with a link to buy it
 * again. Who is due, who may be texted and how many days before are decided in lib/crm.ts (Admin > Reminders);
 * everyone the job cannot text stays on that page for staff to call or message.
 */
export default async function refillReminder(container: MedusaContainer) {
  const { sent } = await autoRemind(container)
  if (sent) container.resolve(ContainerRegistrationKeys.LOGGER).info(`[reminders] ${sent} refill SMS sent`)
}

export const config = { name: "kc-refill-reminder", schedule: "0 5 * * *" }

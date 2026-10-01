import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { Modules } from "@medusajs/framework/utils"
import { hasRealEmail, sendEmail, welcomeEmail } from "../lib/emails"

/** Welcome e-mail for accounts created with an e-mail address (phone sign-ups are welcomed by the register route). */
export default async function customerWelcome({ event, container }: SubscriberArgs<{ id: string }>) {
  const customer = await container.resolve(Modules.CUSTOMER).retrieveCustomer(event.data.id).catch(() => null)
  if (!customer?.has_account || !hasRealEmail(customer.email)) return
  await sendEmail(container, customer.email, welcomeEmail(customer), "welcome")
}

export const config: SubscriberConfig = { event: "customer.created" }

import { MedusaContainer } from "@medusajs/framework/types"
import { sweepAdEvents } from "../lib/ad-order-events"

/** Every 10 minutes: GA4's purchase where the browser's never came, and the cash-on-delivery stages (confirmed, delivered, cancelled, returned) to Meta and GA4. Never throws. */
export default async function adEvents(container: MedusaContainer) {
  const log = container.resolve("logger")
  try {
    const r = await sweepAdEvents(container, log)
    if (r.ga4_purchases || r.stages) log.info(`[ad-events] sent ${r.ga4_purchases} GA4 purchase(s), ${r.stages} order stage(s)`)
  } catch (e: any) {
    log.warn(`[ad-events] ${e.message}`)
  }
}

export const config = { name: "kc-ad-events", schedule: "*/10 * * * *" }

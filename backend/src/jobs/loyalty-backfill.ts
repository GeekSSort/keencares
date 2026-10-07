import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { backfillLoyalty } from "../lib/loyalty"

/**
 * Every 30 minutes: awards loyalty points for any delivered order that has none yet. The award
 * normally happens the moment an order is delivered (lib/orders.ts markDelivered); this sweep
 * catches anything that failed there, and orders that were delivered before the points started
 * if the owner moves the starting day back on the Loyalty page.
 */
export default async function loyaltyBackfill(container: MedusaContainer) {
  const awarded = await backfillLoyalty(container)
  if (awarded) container.resolve(ContainerRegistrationKeys.LOGGER).info(`[loyalty] points awarded for ${awarded} order(s)`)
}

export const config = { name: "kc-loyalty-backfill", schedule: "*/30 * * * *" }

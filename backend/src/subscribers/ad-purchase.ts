import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { sendPurchase } from "../lib/ad-order-events"

/**
 * Tells Meta about a website purchase from the server (Conversions API, lib/ad-events.ts): the same event id as the browser's Pixel
 * (`purchase.KC<n>`), so Meta counts it once, and it still arrives when the Pixel was blocked. Off until a Pixel id and a token are saved
 * on Shop settings > Ads and analytics tags (or META_PIXEL_ID / META_CAPI_TOKEN). Never throws.
 */
export default async function adPurchase({ event, container }: SubscriberArgs<{ id: string }>) {
  const log = container.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    await sendPurchase(container, event.data.id, log)
  } catch (e: any) {
    log.error(`[ad-events] purchase ${event.data.id}: ${e.message}`)
  }
}

export const config: SubscriberConfig = { event: "order.placed" }

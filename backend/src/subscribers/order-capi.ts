import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { env, storefrontUrl } from "../lib/urls"
import { sha256 } from "../lib/tokens"
import { isCounterOrder } from "../lib/counter-rules"
import { getOrder, orderPhone } from "../lib/orders"

/**
 * Tells Meta about a website purchase from the server (Conversions API), so ads are measured even when the
 * browser pixel is blocked. Off until META_PIXEL_ID and META_CAPI_TOKEN are set. The event id is the order id:
 * the storefront's pixel sends the same id, so Meta counts the purchase once. The phone goes hashed. Never throws.
 */
export default async function orderCapi({ event, container }: SubscriberArgs<{ id: string }>) {
  const pixel = env("META_PIXEL_ID"), token = env("META_CAPI_TOKEN")
  if (!pixel || !token) return
  try {
    const order = await getOrder(container, event.data.id)
    if (!order || isCounterOrder(order)) return
    const phone = orderPhone(order)
    const res = await fetch(`https://graph.facebook.com/v21.0/${pixel}/events?access_token=${encodeURIComponent(token)}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ data: [{
        event_name: "Purchase", event_time: Math.floor(new Date(order.created_at).getTime() / 1000), event_id: order.id,
        action_source: "website", event_source_url: storefrontUrl(),
        user_data: { ...(phone ? { ph: [sha256("88" + phone)] } : {}), country: [sha256("bd")] },
        custom_data: { currency: "BDT", value: Number(order.total), order_id: String(order.display_id), contents: (order.items || []).map((i: any) => ({ id: i.product_id, quantity: Number(i.quantity), item_price: Number(i.unit_price) })) },
      }] }),
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) throw new Error(`${res.status} ${(await res.text()).slice(0, 200)}`)
  } catch (e: any) {
    container.resolve(ContainerRegistrationKeys.LOGGER).error(`[capi] ${event.data.id}: ${e.message}`)
  }
}

export const config: SubscriberConfig = { event: "order.placed" }

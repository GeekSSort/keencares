import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { costOf } from "../lib/counter-rules"

/**
 * Writes each product's cost price onto the order line when the order is placed (item.metadata.kc_cost), for
 * website and counter orders alike. Changing a cost price later therefore does not rewrite the profit of old sales.
 * Never throws: a missed snapshot only means the dashboard falls back to today's cost price.
 */
export default async function orderCost({ event, container }: SubscriberArgs<{ id: string }>) {
  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "order", fields: ["id", "items.id", "items.variant_id", "items.metadata"], filters: { id: event.data.id } })
    const items = (((data[0] as any)?.items || []) as any[]).filter((i) => i.variant_id)
    if (!items.length) return
    const { data: variants } = await query.graph({ entity: "variant", fields: ["id", "metadata"], filters: { id: items.map((i) => i.variant_id) } })
    const cost = new Map((variants as any[]).map((v) => [v.id, costOf(v)]))
    const updates = items.filter((i) => cost.get(i.variant_id) != null).map((i) => ({ selector: { id: i.id }, data: { metadata: { ...(i.metadata || {}), kc_cost: cost.get(i.variant_id) } } }))
    if (updates.length) await container.resolve(Modules.ORDER).updateOrderLineItems(updates as any)
  } catch (e: any) {
    container.resolve(ContainerRegistrationKeys.LOGGER).error(`[cost] ${event.data.id}: ${e.message}`)
  }
}

export const config: SubscriberConfig = { event: "order.placed" }

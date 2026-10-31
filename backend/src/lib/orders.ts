import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  capturePaymentWorkflow,
  createOrderFulfillmentWorkflow,
  createOrderShipmentWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
} from "@medusajs/medusa/core-flows"
import { normalizeBdPhone } from "./phone"
import { awardForOrder } from "./loyalty"

export const COD_PROVIDER = "pp_system_default"

export const ORDER_FIELDS = [
  "id", "display_id", "email", "status", "created_at", "total", "subtotal", "item_subtotal", "item_total", "shipping_total", "discount_total", "currency_code", "metadata", "customer_id",
  "shipping_address.first_name", "shipping_address.last_name", "shipping_address.phone",
  "shipping_address.address_1", "shipping_address.address_2", "shipping_address.city",
  "shipping_address.province", "shipping_address.postal_code",
  "items.id", "items.title", "items.product_title", "items.variant_title", "items.quantity", "items.product_id",
  "items.product_handle", "items.thumbnail", "items.unit_price", "items.total", "items.metadata",
  "fulfillments.id", "fulfillments.labels.tracking_number", "fulfillments.delivered_at", "fulfillments.shipped_at",
  "payment_collections.id", "payment_collections.status",
  "payment_collections.payments.id", "payment_collections.payments.provider_id",
  "payment_collections.payments.amount", "payment_collections.payments.captured_at",
]

import type { KcOrder } from "./order-meta"
export type { KcOrder }

export async function getOrder(container: MedusaContainer, id: string): Promise<KcOrder | undefined> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: ORDER_FIELDS, filters: { id } })
  return data[0]
}

export const orderPhone = (o: KcOrder) => normalizeBdPhone(o.shipping_address?.phone)
export const payments = (o: KcOrder) => (o.payment_collections || []).flatMap((pc: any) => pc.payments || [])
export const isCod = (o: KcOrder) => {
  const p = payments(o)
  return !p.length || p.some((x: any) => x.provider_id === COD_PROVIDER)
}
export const customerName = (o: KcOrder) =>
  [o.shipping_address?.first_name, o.shipping_address?.last_name].filter(Boolean).join(" ") || "Customer"
export const fullAddress = (o: KcOrder) => {
  const a = o.shipping_address || {}
  return [a.address_1, a.address_2, a.city, a.province, a.postal_code].filter(Boolean).join(", ")
}
/** Amount the courier collects: whole total for COD, 0 when paid online. */
export const codAmount = (o: KcOrder) => {
  if (!isCod(o)) return 0
  return Number(o.total) || 0
}

export async function setOrderMeta(container: MedusaContainer, o: KcOrder, patch: Record<string, unknown>) {
  const orderService = container.resolve(Modules.ORDER)
  // re-read so a concurrent writer (subscriber, webhook) isn't overwritten
  const fresh = await orderService.retrieveOrder(o.id, { select: ["id", "metadata"] }).catch(() => o)
  const metadata = { ...(fresh.metadata || {}), ...patch }
  await orderService.updateOrders(o.id, { metadata })
  o.metadata = metadata
  return metadata
}

/** Creates a fulfillment for every item and marks it shipped with the courier's tracking number. */
export async function shipWholeOrder(
  container: MedusaContainer,
  o: KcOrder,
  label: { tracking_number: string; tracking_url?: string; label_url?: string }
) {
  const { result: fulfillment } = await createOrderFulfillmentWorkflow(container).run({
    input: {
      order_id: o.id,
      items: (o.items || []).map((i: any) => ({ id: i.id, quantity: Number(i.quantity) })),
      labels: [{ tracking_number: label.tracking_number, tracking_url: label.tracking_url || "", label_url: label.label_url || "" }],
    },
  })
  await createOrderShipmentWorkflow(container).run({
    input: {
      order_id: o.id,
      fulfillment_id: fulfillment.id,
      items: (o.items || []).map((i: any) => ({ id: i.id, quantity: Number(i.quantity) })),
      no_notification: true,
    },
  })
  return fulfillment.id as string
}

/** Delivered: mark the fulfillment delivered and collect the cash payment for COD orders. */
export async function markDelivered(container: MedusaContainer, o: KcOrder) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  for (const f of o.fulfillments || []) {
    if (f.delivered_at) continue
    await markOrderFulfillmentAsDeliveredWorkflow(container).run({ input: { orderId: o.id, fulfillmentId: f.id } })
  }
  for (const p of payments(o)) {
    if (p.captured_at) continue
    try {
      await capturePaymentWorkflow(container).run({ input: { payment_id: p.id } })
    } catch (e: any) {
      logger.warn(`[kc] capture ${p.id} on delivery failed: ${e.message}`)
    }
  }
  try {
    await awardForOrder(container, o)
  } catch (e: any) {
    // the job kc-loyalty-backfill picks up anything missed here
    logger.warn(`[kc] loyalty award for ${o.display_id || o.id} failed: ${e.message}`)
  }
}

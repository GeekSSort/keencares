import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { SMS } from "./bd"
import { parcelStatus, Unified } from "./couriers"
import { getOrder, KcOrder, markDelivered, orderPhone, setOrderMeta } from "./orders"
import { sendSms } from "./sms"
import { emailOrder } from "./emails"

/** Apply a courier status to an order: saves it, and on delivery completes the order + texts the customer. */
export async function applyCourierStatus(container: MedusaContainer, order: KcOrder, status: Unified, raw: string) {
  const info = order.metadata?.kc_courier
  if (!info || info.status === status) {
    if (info && info.courier_status !== raw) await setOrderMeta(container, order, { kc_courier: { ...info, courier_status: raw } })
    return false
  }
  await setOrderMeta(container, order, {
    kc_courier: { ...info, status, courier_status: raw, updated_at: new Date().toISOString() },
  })
  if (status === "delivered") {
    await markDelivered(container, order)
    await sendSms(container, orderPhone(order), SMS.delivered(order.display_id), "order-delivered")
    await emailOrder(container, order.id, "delivered")
  }
  return true
}

/** Checks every parcel that is still on the way. */
export async function syncCourierStatuses(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const since = new Date(Date.now() - 1000 * 60 * 60 * 24 * 45)
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "metadata"],
    filters: { created_at: { $gte: since } } as any,
    pagination: { take: 1000 },
  })
  let changed = 0
  for (const row of data as any[]) {
    const c = row.metadata?.kc_courier
    if (!c || ["delivered", "cancelled"].includes(c.status)) continue
    try {
      const { status, raw } = await parcelStatus(c.name, c.consignment_id)
      const order = await getOrder(container, row.id)
      if (order && (await applyCourierStatus(container, order, status, raw))) changed++
    } catch (e: any) {
      logger.warn(`[courier-sync] ${row.id}: ${e.message}`)
    }
  }
  if (changed) logger.info(`[courier-sync] ${changed} order(s) updated`)
  return changed
}

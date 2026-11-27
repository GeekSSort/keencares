import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { SMS } from "./sms-texts"
import { parcelStatus, Unified } from "./couriers"
import { getOrder, KcOrder, markDelivered, orderPhone, setOrderMeta } from "./orders"
import { sendSms } from "./sms"
import { emailOrder } from "./emails"
import { courierMove, withOrderLock } from "./order-lifecycle"

/** Reads every row `fetch` can give, a page at a time, until a page comes back short. */
export async function pageAll<T>(fetch: (skip: number, take: number) => Promise<T[]>, take = 500): Promise<T[]> {
  const all: T[] = []
  for (let skip = 0; ; skip += take) {
    const page = await fetch(skip, take)
    all.push(...page)
    if (page.length < take) return all
  }
}

/**
 * Every order placed in the last `days` days, with its metadata, newest first. Paged, not capped: a single
 * `take: 1000` read silently skipped parcels once the shop passed 1,000 orders in the window (counter sales count).
 */
export async function recentOrders(container: MedusaContainer, days: number): Promise<{ id: string; metadata: any }[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const since = new Date(Date.now() - 1000 * 60 * 60 * 24 * days)
  return pageAll(async (skip, take) => {
    const { data } = await query.graph({
      entity: "order",
      fields: ["id", "metadata"],
      filters: { created_at: { $gte: since } } as any,
      pagination: { skip, take, order: { created_at: "DESC" } },
    })
    return data as any[]
  })
}

/**
 * Apply a courier status to an order: saves it, and on delivery completes the order + texts the customer.
 * One change at a time per order (`withOrderLock`), and the order is read again once it is this call's turn, so a webhook and the 30-minute job
 * that arrive together cannot both deliver it. `courierMove` decides what is allowed: a delivered or returned parcel is final for a courier
 * report. On delivery the bookkeeping (fulfillment, cash, points) runs BEFORE the status is saved: it used to be saved first, and when the
 * bookkeeping threw, the order stayed "delivered" for good (the job skips delivered ones) with its cash never captured. Now a failure leaves the
 * parcel as it was and the next report tries again (`markDelivered` skips what is already done).
 */
export async function applyCourierStatus(container: MedusaContainer, order: KcOrder, status: Unified, raw: string, by: "courier" | "staff" = "courier") {
  return withOrderLock(order.id, async () => {
    const fresh = (await getOrder(container, order.id)) ?? order
    const info = fresh.metadata?.kc_courier
    const move = courierMove(info?.status, status, by)
    if (move === "blocked") return false
    if (move === "same") {
      if (info && info.courier_status !== raw) await setOrderMeta(container, fresh, { kc_courier: { ...info, courier_status: raw } })
      return false
    }
    if (status === "delivered") await markDelivered(container, fresh)
    await setOrderMeta(container, fresh, {
      kc_courier: { ...info, status, courier_status: raw, updated_at: new Date().toISOString() },
    })
    if (status === "delivered") {
      await sendSms(container, orderPhone(fresh), SMS.delivered(fresh.display_id), "order-delivered")
      await emailOrder(container, fresh.id, "delivered")
    }
    return true
  })
}

/** Checks every parcel that is still on the way. */
export async function syncCourierStatuses(container: MedusaContainer) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  let changed = 0
  for (const row of await recentOrders(container, 45)) {
    const c = row.metadata?.kc_courier
    if (!c || ["delivered", "cancelled"].includes(c.status)) continue
    try {
      const { status, raw } = await parcelStatus(container, c.name, c.consignment_id)
      const order = await getOrder(container, row.id)
      if (order && (await applyCourierStatus(container, order, status, raw))) changed++
    } catch (e: any) {
      logger.warn(`[courier-sync] ${row.id}: ${e.message}`)
    }
  }
  if (changed) logger.info(`[courier-sync] ${changed} order(s) updated`)
  return changed
}

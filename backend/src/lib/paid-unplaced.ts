import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { pageAll } from "./courier-sync"
import { TG, tellOwner } from "./telegram"
import { FEED, tellAdmins } from "./admin-feed"

/**
 * Money taken, no order. A gateway can take the customer's money and then the order fails to be placed (the last unit sold in between, a
 * database blip, a restart mid-way). The customer was told "contact us" and the owner was told nothing: no alert fired because the return routes
 * answer with a redirect, not a 5xx, and no job ever looked at it again. Now the cart is marked (`metadata.kc_paid_unplaced`), the owner is told on
 * Telegram, and a job tries to place the order again every few minutes until it works or someone deals with it.
 */
export type PaidUnplaced = { gateway: string; ref: string; amount: number; error: string; at: string; alerted_at?: string; recovered_at?: string }

const REMIND_MS = 6 * 60 * 60_000
const WATCH_DAYS = 7

/** Pure: has this been told to the owner recently enough that it should stay quiet? */
export const shouldRemind = (info: Pick<PaidUnplaced, "alerted_at">, now: number) => !info.alerted_at || now - new Date(info.alerted_at).getTime() >= REMIND_MS

/** Marks the cart and tells the owner. Never throws: it runs while a customer is looking at an error page. */
export async function flagPaidUnplaced(container: MedusaContainer, cartId: string, p: { gateway: string; ref: string; amount: number; error: string }, now = Date.now()): Promise<void> {
  try {
    const carts = container.resolve(Modules.CART)
    const cart = await carts.retrieveCart(cartId, { select: ["id", "metadata"] })
    const before = cart.metadata?.kc_paid_unplaced as PaidUnplaced | undefined
    const info: PaidUnplaced = { ...before, gateway: p.gateway, ref: p.ref, amount: p.amount, error: p.error.slice(0, 200), at: before?.at || new Date(now).toISOString() }
    const tell = shouldRemind(info, now)
    if (tell) info.alerted_at = new Date(now).toISOString()
    await carts.updateCarts(cartId, { metadata: { ...(cart.metadata || {}), kc_paid_unplaced: info } })
    if (tell) {
      await tellAdmins(container, FEED.paidNoOrder(p))
      await tellOwner(TG.paidNoOrder({ ...p, cart: cartId }))
    }
  } catch (e: any) {
    console.error(`[paid-unplaced] could not record ${cartId}: ${e.message}`)
    await tellOwner(TG.paidNoOrder({ ...p, cart: cartId })).catch(() => undefined)
  }
}

/** Tries to place the order for every marked cart that is still a cart. Returns what happened, for the log and the test. */
export async function sweepPaidUnplaced(container: MedusaContainer, place: (cartId: string) => Promise<string>, now = Date.now()) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const since = new Date(now - WATCH_DAYS * 86_400_000)
  const rows = await pageAll(async (skip, take) => {
    const { data } = await query.graph({
      entity: "cart",
      fields: ["id", "metadata", "completed_at"],
      filters: { updated_at: { $gte: since }, completed_at: null } as any,
      pagination: { skip, take, order: { updated_at: "DESC" } },
    })
    return data as any[]
  })
  const marked = rows.filter((r) => r.metadata?.kc_paid_unplaced && !r.metadata.kc_paid_unplaced.recovered_at)
  let placed = 0
  let still = 0
  for (const r of marked) {
    const info = r.metadata.kc_paid_unplaced as PaidUnplaced
    try {
      const orderId = await place(r.id)
      placed++
      await tellOwner(TG.paidRecovered({ cart: r.id, order: orderId, gateway: info.gateway, amount: info.amount }))
    } catch (e: any) {
      still++
      if (shouldRemind(info, now)) {
        await tellOwner(TG.paidNoOrder({ gateway: info.gateway, ref: info.ref, amount: info.amount, error: e.message, cart: r.id }))
        const carts = container.resolve(Modules.CART)
        await carts.updateCarts(r.id, { metadata: { ...r.metadata, kc_paid_unplaced: { ...info, error: String(e.message).slice(0, 200), alerted_at: new Date(now).toISOString() } } })
      }
    }
  }
  return { marked: marked.length, placed, still }
}

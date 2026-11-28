import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { changeStock } from "./counter-stock"
import { canRestock, restockLines, withOrderLock, type ParcelItem } from "./order-lifecycle"
import type { Restocked } from "./order-meta"
import { setOrderMeta } from "./orders"

/**
 * A parcel came back: put its pieces back on the shelf in one step (staff used to correct each product's count by hand on Inventory).
 * Only the count moves: the order, the money and the books stay as they are, and a customer who had already paid is refunded separately.
 */
const FIELDS = [
  "id", "display_id", "status", "metadata", "fulfillments.id", "fulfillments.delivered_at",
  "items.id", "items.title", "items.product_title", "items.variant_id", "items.detail.fulfilled_quantity", "items.detail.return_received_quantity",
]

async function load(container: MedusaContainer, orderId: string): Promise<any> {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "order", fields: FIELDS, filters: { id: orderId } })
  if (!data[0]) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found")
  return data[0]
}

const pieces = (lines: { quantity: number }[]) => lines.reduce((s, l) => s + l.quantity, 0)

export function restockReturned(container: MedusaContainer, orderId: string, by: string | null) {
  return withOrderLock(orderId, async () => {
    const order = await load(container, orderId)
    const can = canRestock(order)
    if (!can.ok) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, can.reason)
    const ids = ((order.items || []) as ParcelItem[]).map((i) => i.variant_id).filter(Boolean) as string[]
    const { data: variants } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "variant", fields: ["id", "manage_inventory"], filters: { id: ids } })
    const counted = new Set((variants as { id: string; manage_inventory?: boolean }[]).filter((v) => v.manage_inventory).map((v) => v.id))
    const { lines, uncounted } = restockLines(order.items || [], (id) => counted.has(id))
    // nothing left the shelf for it (the shipping was never recorded): there is nothing to give back
    if (!lines.length && !uncounted.length) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Nothing to add: no stock left the shelf for this parcel")
    // only uncounted products: nothing to add, but the parcel is back and is marked so (it used to stay waiting for ever)
    const mark = (done: Restocked["lines"]): Restocked => ({ at: new Date().toISOString(), by, lines: done })
    // marked before the stock moves: a failure half way must not let a second press add the first products twice
    await setOrderMeta(container, order, { kc_restocked: mark(lines) })
    const done: Restocked["lines"] = []
    const failed: string[] = []
    for (const line of lines) {
      try {
        await changeStock(container, line.variant_id, line.quantity)
        done.push(line)
      } catch (e: any) {
        container.resolve(ContainerRegistrationKeys.LOGGER).error(`[restock] KC-${order.display_id} ${line.title}: ${e.message}`)
        failed.push(line.title)
      }
    }
    // Undo takes off only what really went on
    if (failed.length) await setOrderMeta(container, order, { kc_restocked: done.length ? mark(done) : null })
    return { display_id: order.display_id as number, pieces: pieces(done), uncounted, failed }
  })
}

export function undoRestock(container: MedusaContainer, orderId: string) {
  return withOrderLock(orderId, async () => {
    const order = await load(container, orderId)
    const was = order.metadata?.kc_restocked as Restocked | null | undefined
    if (!was) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Nothing was added back for this order")
    await setOrderMeta(container, order, { kc_restocked: null })
    // what really came off: pieces sold since cannot be taken back, and saying they were would be wrong
    let taken = 0
    for (const line of was.lines) {
      const { before, after } = await changeStock(container, line.variant_id, -line.quantity, { floorAtZero: true })
      taken += Math.max(0, (before ?? after) - after)
    }
    return { display_id: order.display_id as number, pieces: taken, short: pieces(was.lines) - taken }
  })
}

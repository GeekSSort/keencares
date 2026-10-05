import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dhakaMidnight } from "./bd"
import { CounterPayment, pricedVariants, sellAtCounter, setStock } from "./counter"
import { store } from "./print"
import { getTax } from "./tax"

/**
 * The offline till. The desktop app (desktop/) keeps a copy of the catalogue on the counter PC and, when the
 * internet is down, sells from that copy and saves each sale on the PC. When the connection returns it sends
 * them here and they become ordinary counter orders. Two rules shape this file:
 *   - a sale that already happened is never refused: the goods and the money have changed hands
 *   - the same sale is never recorded twice, however often the app sends it (its own id is the key)
 */

/** Everything the counter PC needs to sell without the server: products with prices, the tax rule, the receipt header. */
export async function offlineCatalog(container: MedusaContainer) {
  const tax = await getTax(container)
  const items = await pricedVariants(container, {}, 5000)
  const s = store()
  return {
    fetched_at: new Date().toISOString(),
    store: { name: s.name, address: s.address, phone: s.phone, web: s.web },
    tax: { on: tax.on, name: tax.name, included: tax.included, number: tax.number },
    items: items.map((i) => ({ variant_id: i.variant_id, title: i.title, variant_title: i.variant_title, barcode: i.barcode, sku: i.sku, price: i.price, tax_rate: i.tax_rate, thumbnail: i.thumbnail })),
  }
}

export type OfflineSale = {
  offline_id: string
  receipt_no: string
  sold_at: string
  // unit_price is what the customer was charged for one, from the copy on the PC
  items: { variant_id: string; quantity: number; unit_price: number }[]
  discount?: number | null
  payment: CounterPayment
  transaction_id?: string | null
  // what the customer paid in all, as printed on the offline receipt
  payable: number
}

/** The order an offline sale already became, if it was sent before. */
async function alreadySynced(container: MedusaContainer, offlineId: string) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "order", fields: ["id", "display_id", "total", "metadata"], filters: { created_at: { $gte: dhakaMidnight(30) } } as any,
    // ponytail: scans a month of orders for the sale's id; fine to a few thousand, then give it its own column
    pagination: { take: 10000, order: { created_at: "DESC" } },
  })
  return (data as any[]).find((o) => o.metadata?.kc_offline?.id === offlineId)
}

/**
 * A product sold offline may have been sold on the website at the same time. The pieces have left the shop, so
 * the shelf count is lifted just enough for this sale to go through (it then ends at zero), and the shortfall
 * is reported so the owner can recount.
 */
async function coverOversell(container: MedusaContainer, items: OfflineSale["items"]) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "variant",
    fields: ["id", "manage_inventory", "allow_backorder", "product.title", "inventory_items.inventory.location_levels.stocked_quantity", "inventory_items.inventory.location_levels.reserved_quantity"],
    filters: { id: items.map((i) => i.variant_id) },
  })
  const notes: string[] = []
  for (const v of data as any[]) {
    if (!v.manage_inventory || v.allow_backorder) continue
    const levels = ((v.inventory_items || []) as any[]).flatMap((ii) => ii.inventory?.location_levels || [])
    const stocked = levels.reduce((s: number, l: any) => s + Number(l.stocked_quantity || 0), 0)
    const available = stocked - levels.reduce((s: number, l: any) => s + Number(l.reserved_quantity || 0), 0)
    const wanted = items.filter((i) => i.variant_id === v.id).reduce((n, i) => n + i.quantity, 0)
    if (wanted <= available) continue
    await setStock(container, v.id, stocked + (wanted - available))
    notes.push(`${v.product?.title || "A product"}: ${wanted - available} more sold than the shelf count showed. Recount it.`)
  }
  return notes
}

/** Records one sale made offline. Safe to call again for the same sale. */
export async function syncOfflineSale(container: MedusaContainer, sale: OfflineSale, staffId?: string) {
  const before = await alreadySynced(container, sale.offline_id)
  if (before) return { offline_id: sale.offline_id, order_id: before.id as string, display_id: before.display_id as number, total: Number(before.total), status: "already" as const, notes: [] as string[] }

  const notes = await coverOversell(container, sale.items)
  // The sale is booked at today's prices, and the gap to what the customer really paid goes in as a discount, so the
  // order's total equals the money taken. That covers the cashier's own discount and a price raised during the outage.
  const now = new Map((await pricedVariants(container, { id: sale.items.map((i) => i.variant_id) }, 500)).map((v) => [v.variant_id, v.price]))
  const missing = sale.items.filter((i) => !now.has(i.variant_id))
  if (missing.length) throw new Error("A product on this sale is no longer in the shop's catalogue. Ring it up by hand and remove it from the offline list.")
  const worthNow = sale.items.reduce((s, i) => s + (now.get(i.variant_id) as number) * i.quantity, 0)
  const worthCharged = sale.items.reduce((s, i) => s + i.unit_price * i.quantity, 0) - (sale.discount || 0)
  const discount = Math.max(0, Math.round(worthNow - worthCharged))
  // ponytail: a price LOWERED during the outage cannot be booked as a surcharge; the order is then lower than the cash
  // taken and the note below says by how much. Rare: it needs a price cut while the counter was offline.
  if (worthCharged > worthNow) notes.push(`The price went down while the till was offline: ৳${worthCharged - worthNow} more was taken than this order shows.`)

  const r = await sellAtCounter(
    container,
    { items: sale.items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })), payment: sale.payment, transaction_id: sale.transaction_id || null, discount: discount || null },
    staffId,
    { offline: { id: sale.offline_id, receipt: sale.receipt_no, sold_at: sale.sold_at, charged: sale.payable } }
  )
  if (r.warning) notes.push(r.warning)
  if (Math.abs(r.total - sale.payable) > 0.009 && worthCharged <= worthNow) notes.push(`The receipt said ৳${sale.payable}; the order came to ৳${r.total}. Check the tax settings.`)
  return { offline_id: sale.offline_id, order_id: r.order_id, display_id: r.display_id as number, total: r.total, status: "synced" as const, notes }
}

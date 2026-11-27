import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dhakaMidnight } from "./dates"
import { CounterPayment } from "./counter-rules"
import { pricedVariants } from "./counter-catalogue"
import { sellAtCounter } from "./counter-sale"
import { changeStock } from "./counter-stock"
import { withKeyLock } from "./key-lock"
import { store } from "./print"
import { getTax } from "./tax"
import { readOrders } from "./order-feed"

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
  // ponytail: scans three months of orders for the sale's id (all of them: a miss here would book the sale twice; it was one month, so a till that came
  // back online after more than a month sent its old sales again as new ones); give it its own column when that gets slow
  const data = await readOrders(container, { fields: ["id", "display_id", "total", "metadata"], filters: { created_at: { $gte: dhakaMidnight(90) } } })
  return data.find((o) => o.metadata?.kc_offline?.id === offlineId)
}

type StockRow = { id: string; manage_inventory?: boolean; allow_backorder?: boolean; product?: { title?: string } | null; inventory_items?: any[] }

/**
 * For each product a sale needs more pieces of than the shelf count shows: the count to set so the sale can go through
 * (it ends at zero), and a note telling the owner to recount. Products that do not track stock, or allow backorders, are left alone.
 */
export function planOversell(rows: StockRow[], items: { variant_id: string; quantity: number }[]) {
  const fixes: { variant_id: string; stocked: number }[] = []
  const notes: string[] = []
  for (const v of rows) {
    if (!v.manage_inventory || v.allow_backorder) continue
    const levels = (v.inventory_items || []).flatMap((ii) => ii.inventory?.location_levels || [])
    const stocked = levels.reduce((s: number, l: any) => s + Number(l.stocked_quantity || 0), 0)
    const available = stocked - levels.reduce((s: number, l: any) => s + Number(l.reserved_quantity || 0), 0)
    const wanted = items.filter((i) => i.variant_id === v.id).reduce((n, i) => n + i.quantity, 0)
    if (wanted <= available) continue
    fixes.push({ variant_id: v.id, stocked: stocked + (wanted - available) })
    notes.push(`${v.product?.title || "A product"}: ${wanted - available} more sold than the shelf count showed. Recount it.`)
  }
  return { fixes, notes }
}

/**
 * The sale is booked at today's prices, and the gap to what the customer really paid goes in as a discount, so the order's
 * total equals the money taken. That covers the cashier's own discount and a price raised during the outage. A price LOWERED
 * during the outage cannot be booked as a surcharge: the order is then lower than the cash taken and `note` says by how much.
 */
export function planOfflineDiscount(items: { variant_id: string; quantity: number; unit_price: number }[], priceNow: Map<string, number>, saleDiscount?: number | null) {
  const missing = items.filter((i) => !priceNow.has(i.variant_id)).map((i) => i.variant_id)
  const worthNow = items.reduce((s, i) => s + (priceNow.get(i.variant_id) ?? 0) * i.quantity, 0)
  const worthCharged = items.reduce((s, i) => s + i.unit_price * i.quantity, 0) - (saleDiscount || 0)
  const discount = Math.max(0, Math.round(worthNow - worthCharged))
  const note = worthCharged > worthNow ? `The price went down while the till was offline: ৳${worthCharged - worthNow} more was taken than this order shows.` : null
  return { missing, worthNow, worthCharged, discount, note }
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
  const { fixes, notes } = planOversell(data as StockRow[], items)
  // lift each shelf by the shortfall (a change applied to the shelf as it is now), not to an absolute number worked out a moment ago
  const stockedNow = new Map((data as any[]).map((v) => [v.id, ((v.inventory_items || []) as any[]).flatMap((ii) => ii.inventory?.location_levels || []).reduce((s: number, l: any) => s + Number(l.stocked_quantity || 0), 0)]))
  for (const f of fixes) {
    const delta = f.stocked - (stockedNow.get(f.variant_id) ?? 0)
    if (delta > 0) await changeStock(container, f.variant_id, delta)
  }
  return notes
}

/**
 * Records one sale made offline. Safe to call again for the same sale, and safe to call twice at once: the desktop app's 20-second timer, a sale
 * being rung up and a retry could all send the same sale together, and each one's "has it been synced?" check ran before any of them created
 * the order, so the sale was booked twice (stock and cash twice). One at a time per sale id, and the check is made again inside the lock.
 *
 * `discountMaxPercent` is the cap of the login that sent it (a cashier's), if any. The goods and the money have already changed hands, so the sale
 * is never refused for it, but a discount above the cap is reported (`overCap`) so the owner sees it.
 */
export function syncOfflineSale(container: MedusaContainer, sale: OfflineSale, staffId?: string, discountMaxPercent?: number | null) {
  return withKeyLock(`offline:${sale.offline_id}`, () => syncOfflineSaleNow(container, sale, staffId, discountMaxPercent))
}

/** Pure: is this discount above the percent a cashier may give? (null / undefined cap = no limit) */
export function overDiscountCap(discount: number, worth: number, maxPercent: number | null | undefined): boolean {
  if (maxPercent == null || worth <= 0 || discount <= 0) return false
  return (discount / worth) * 100 > maxPercent + 0.0001
}

async function syncOfflineSaleNow(container: MedusaContainer, sale: OfflineSale, staffId?: string, discountMaxPercent?: number | null) {
  const before = await alreadySynced(container, sale.offline_id)
  if (before) return { offline_id: sale.offline_id, order_id: before.id as string, display_id: before.display_id as number, total: Number(before.total), status: "already" as const, notes: [] as string[], overCap: false }

  // everything that can refuse the sale is checked BEFORE the shelf is lifted: it used to be lifted first, so a sale that was then refused (a
  // product gone from the catalogue) left the shelf higher, and the desktop's retry every 20 seconds lifted it again and again
  // The sale is booked at today's prices, and the gap to what the customer really paid goes in as a discount, so the
  // order's total equals the money taken. That covers the cashier's own discount and a price raised during the outage.
  const now = new Map((await pricedVariants(container, { id: sale.items.map((i) => i.variant_id) }, 500)).map((v) => [v.variant_id, v.price]))
  if (sale.items.some((i) => !now.has(i.variant_id))) throw new Error("A product on this sale is no longer in the shop's catalogue. Ring it up by hand and remove it from the offline list.")
  const plan = planOfflineDiscount(sale.items, new Map([...now].map(([id, price]) => [id, price as number])), sale.discount)
  const { discount, worthNow, worthCharged } = plan
  const notes: string[] = []
  notes.push(...(await coverOversell(container, sale.items)))
  if (plan.note) notes.push(plan.note)
  const overCap = overDiscountCap(discount, worthNow, discountMaxPercent)
  if (overCap) notes.push(`A discount of ৳${discount} on ৳${worthNow} is more than the ${discountMaxPercent}% this login may give.`)

  const r = await sellAtCounter(
    container,
    { items: sale.items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })), payment: sale.payment, transaction_id: sale.transaction_id || null, discount: discount || null },
    staffId,
    { offline: { id: sale.offline_id, receipt: sale.receipt_no, sold_at: sale.sold_at, charged: sale.payable } }
  )
  if (r.warning) notes.push(r.warning)
  if (Math.abs(r.total - sale.payable) > 0.009 && worthCharged <= worthNow) notes.push(`The receipt said ৳${sale.payable}; the order came to ৳${r.total}. Check the tax settings.`)
  return { offline_id: sale.offline_id, order_id: r.order_id, display_id: r.display_id as number, total: r.total, status: "synced" as const, notes, overCap }
}

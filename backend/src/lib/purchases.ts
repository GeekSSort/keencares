import { MedusaContainer } from "@medusajs/framework/types"
import { graphAll, readRows } from "./read-all"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { dhakaDay, dhakaMidnight } from "./dates"
import { costOf, LOW_STOCK } from "./counter-rules"
import { changeStock, setCost, setExpiry, setPrice } from "./counter-stock"
import { withKeyLock } from "./key-lock"
import { averageCost, countsAsSale, purchaseTotal } from "./finance"
import { kc } from "./kc-service"
import { removePayouts } from "./drawer-payouts"
import { readOrders } from "./order-feed"

export type PurchaseInput = {
  supplier: string
  bought_on: string
  invoice_no?: string | null
  items: { variant_id: string; quantity: number; cost: number; price?: number | null; expiry?: string | null }[]
  paid: number
  tax?: number | null
  note?: string | null
}

/**
 * Records stock bought from a supplier. For every line the quantity is added to the shelf count (which also turns
 * stock tracking on) and the cost price is updated. The new cost price is the average of what is on the shelf and
 * what just arrived, weighted by quantity, so profit stays right when the buying price changes between deliveries.
 */
export async function receivePurchase(container: MedusaContainer, input: PurchaseInput, staffId?: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "variant",
    fields: ["id", "title", "metadata", "manage_inventory", "product.id", "product.title", "inventory_items.inventory.location_levels.stocked_quantity"],
    filters: { id: input.items.map((i) => i.variant_id) },
  })
  const variants = new Map((data as any[]).map((v) => [v.id, v]))
  const lines = input.items.map((i) => {
    const v = variants.get(i.variant_id)
    if (!v) throw new MedusaError(MedusaError.Types.NOT_FOUND, "A product on this purchase no longer exists")
    return { ...i, product_id: v.product?.id as string, title: (v.product?.title || v.title) as string }
  })
  const total = purchaseTotal(lines)
  if (input.paid > total) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The amount paid is more than the purchase total")

  // the purchase is saved first: if a stock update then fails, the record of what arrived is not lost
  const purchase = await kc(container).createPurchases({
    supplier: input.supplier.trim(), bought_on: input.bought_on, invoice_no: input.invoice_no || null,
    items: lines.map((l) => ({ variant_id: l.variant_id, title: l.title, quantity: l.quantity, cost: l.cost, ...(l.expiry ? { expiry: l.expiry } : {}) })) as any,
    total, paid: input.paid, tax: Math.min(input.tax || 0, total), note: input.note || null, created_by: staffId || null,
  } as any)
  // Each line is applied to the shelf as it is NOW, one after another: the shelf is read fresh for the cost average, and the pieces are ADDED
  // (changeStock), never written back as a total worked out earlier. Two lines for the same product both count (the second used to overwrite
  // the first), and a sale made while the form was open is not lost.
  for (const l of lines) {
    const facts = await purchaseFacts(container, l.variant_id)
    const onShelf = facts.stocked ?? 0
    const average = averageCost(onShelf, facts.cost, l.quantity, l.cost)
    await changeStock(container, l.variant_id, l.quantity)
    await setCost(container, l.variant_id, average)
    if (l.price) await setPrice(container, l.variant_id, l.price)
    // The delivery's expiry is kept on the purchase line as its own batch (lib/batches.ts). The product's own date
    // is only filled in when the shelf was empty: pieces already there keep their date, or stay undated.
    if (l.expiry && l.product_id && onShelf <= 0) await setExpiry(container, l.product_id, l.expiry, false)
  }
  return purchase
}

/** What the Purchases page shows beside a product being bought: what is on the shelf and what it cost last time. */
export async function purchaseFacts(container: MedusaContainer, variantId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "variant", fields: ["id", "metadata", "manage_inventory", "inventory_items.inventory.location_levels.stocked_quantity"], filters: { id: variantId } })
  const v = data[0] as any
  if (!v) return { stocked: null, cost: null }
  const stocked = v.manage_inventory ? ((v.inventory_items || []) as any[]).flatMap((ii) => ii.inventory?.location_levels || []).reduce((s: number, l: any) => s + Number(l.stocked_quantity || 0), 0) : null
  return { stocked: stocked as number | null, cost: costOf(v) }
}

/** Purchases of one month, newest first, plus what is still owed to each supplier (over all time). */
export async function listPurchases(container: MedusaContainer, month?: string) {
  const m = /^\d{4}-\d{2}$/.test(String(month)) ? String(month) : dhakaDay(new Date()).slice(0, 7)
  const service = kc(container)
  const purchases = await readRows((skip, take) => service.listPurchases({ bought_on: { $gte: `${m}-01`, $lte: `${m}-31` } } as any, { order: { bought_on: "DESC", created_at: "DESC" }, skip, take }))
  // ponytail: adds up every purchase ever made to find what is owed; fine to a few thousand, then keep a running balance
  const all = await readRows((skip, take) => service.listPurchases({}, { select: ["supplier", "total", "paid"], skip, take }))
  const owed = new Map<string, number>()
  for (const p of all) owed.set(p.supplier, (owed.get(p.supplier) || 0) + Number(p.total) - Number(p.paid))
  return {
    month: m,
    purchases,
    total: purchases.reduce((s, p) => s + Number(p.total), 0),
    suppliers: [...owed.keys()].sort((a, b) => a.localeCompare(b)),
    dues: [...owed.entries()].filter(([, due]) => due > 0).map(([supplier, due]) => ({ supplier, due })).sort((a, b) => b.due - a.due),
  }
}

/** Records money paid to the supplier against one purchase. */
export async function payPurchase(container: MedusaContainer, id: string, amount: number) {
  const service = kc(container)
  const p = await service.retrievePurchase(id)
  const due = Number(p.total) - Number(p.paid)
  if (amount > due) throw new MedusaError(MedusaError.Types.INVALID_DATA, `Only ৳${due} is still owed on this purchase`)
  return service.updatePurchases({ id, paid: Number(p.paid) + amount } as any)
}

/**
 * Records money paid to a supplier. It goes against their unpaid purchases, oldest first, so the owner only
 * has to know "I paid Rahim ৳5,000", not which delivery it was for.
 */
export async function paySupplier(container: MedusaContainer, supplier: string, amount: number) {
  const service = kc(container)
  const open = (await readRows((skip, take) => service.listPurchases({ supplier }, { order: { bought_on: "ASC", created_at: "ASC" }, skip, take }))).filter((p) => Number(p.total) > Number(p.paid))
  const owed = open.reduce((s, p) => s + Number(p.total) - Number(p.paid), 0)
  if (amount > owed) throw new MedusaError(MedusaError.Types.INVALID_DATA, `You only owe ${supplier} ৳${owed}`)
  let left = amount
  for (const p of open) {
    if (left <= 0) break
    const part = Math.min(left, Number(p.total) - Number(p.paid))
    await service.updatePurchases({ id: p.id, paid: Number(p.paid) + part } as any)
    left -= part
  }
  return { supplier, paid: amount, still_owed: owed - amount }
}

export type PurchaseEdit = { supplier: string; bought_on: string; invoice_no?: string | null; note?: string | null; tax?: number | null }

/** Corrects a purchase's details (who, when, invoice number, tax, note). The products on it are not changed here. */
export async function editPurchase(container: MedusaContainer, id: string, input: PurchaseEdit) {
  const service = kc(container)
  const p = await service.retrievePurchase(id)
  return service.updatePurchases({ id, supplier: input.supplier.trim(), bought_on: input.bought_on, invoice_no: input.invoice_no || null, note: input.note || null, tax: Math.min(input.tax || 0, Number(p.total)) } as any)
}

/**
 * Removes a purchase entered by mistake and takes its quantities back off the shelf counts (never below zero).
 * Cost prices are left as they are: an average cannot be un-averaged, so the owner checks them on Inventory.
 */
export async function deletePurchase(container: MedusaContainer, id: string) {
  const service = kc(container)
  // one at a time per purchase: a double click used to run twice, and both runs took the quantities off the shelf
  return withKeyLock(`purchase:${id}`, async () => {
    const p = await service.retrievePurchase(id) // the second call finds it gone and says so
    const items = ((p.items as unknown) as any[]) || []
    for (const item of items) {
      const facts = await purchaseFacts(container, item.variant_id)
      if (facts.stocked !== null) await changeStock(container, item.variant_id, -Number(item.quantity), { floorAtZero: true })
    }
    await service.deletePurchases(id)
    await removePayouts(container, id)
    return { id, pieces: items.reduce((s, i) => s + Number(i.quantity), 0) }
  })
}

/**
 * What to buy: products that are out or running low, grouped by the supplier they last came from, with the last
 * buying price and how many sold in the last 30 days (a guide to how many to order).
 */
export async function reorderList(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: variants } = await graphAll(query, {
    entity: "variant",
    fields: ["id", "product.title", "product.thumbnail", "product.status", "inventory_items.inventory.location_levels.stocked_quantity", "inventory_items.inventory.location_levels.reserved_quantity"],
    filters: { manage_inventory: true } as any,
    
  })
  const orders = await readOrders(container, { fields: ["id", "status", "metadata", "items.variant_id", "items.quantity"], filters: { created_at: { $gte: dhakaMidnight(29) } } })
  const sold = new Map<string, number>()
  for (const o of (orders as any[]).filter(countsAsSale)) for (const i of o.items || []) sold.set(i.variant_id, (sold.get(i.variant_id) || 0) + Number(i.quantity))
  // the newest purchase that carried each product
  const last = new Map<string, { supplier: string; cost: number; bought_on: string }>()
  for (const p of await readRows((skip, take) => kc(container).listPurchases({}, { select: ["supplier", "bought_on", "items"], order: { bought_on: "DESC", created_at: "DESC" }, skip, take })))
    for (const i of ((p.items as unknown) as any[]) || []) if (!last.has(i.variant_id)) last.set(i.variant_id, { supplier: p.supplier, cost: Number(i.cost), bought_on: p.bought_on })

  const groups = new Map<string, { supplier: string; items: { variant_id: string; title: string; thumbnail: string | null; available: number; sold_30: number; suggest: number; last_cost: number | null }[] }>()
  for (const v of variants as any[]) {
    if (v.product?.status !== "published") continue
    const levels = ((v.inventory_items || []) as any[]).flatMap((ii) => ii.inventory?.location_levels || [])
    const available = levels.reduce((s: number, l: any) => s + Number(l.stocked_quantity || 0) - Number(l.reserved_quantity || 0), 0)
    if (available > LOW_STOCK) continue
    const from = last.get(v.id)
    const sold_30 = sold.get(v.id) || 0
    const g = groups.get(from?.supplier || "") || { supplier: from?.supplier || "", items: [] }
    // enough for another month at the rate it sold, and never fewer than a handful
    g.items.push({ variant_id: v.id, title: v.product.title, thumbnail: v.product.thumbnail || null, available: Math.max(0, available), sold_30, suggest: Math.max(sold_30 - Math.max(0, available), LOW_STOCK + 1), last_cost: from?.cost ?? null })
    groups.set(g.supplier, g)
  }
  const list = [...groups.values()].map((g) => ({ ...g, items: g.items.sort((a, b) => b.sold_30 - a.sold_30) })).sort((a, b) => (a.supplier ? 0 : 1) - (b.supplier ? 0 : 1) || a.supplier.localeCompare(b.supplier))
  return { groups: list, count: list.reduce((n, g) => n + g.items.length, 0) }
}

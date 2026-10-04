import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { dhakaDay } from "./bd"
import { costOf, setCost, setStock } from "./counter"
import { averageCost, purchaseTotal } from "./finance"
import { kc } from "./reviews"

export type PurchaseInput = {
  supplier: string
  bought_on: string
  invoice_no?: string | null
  items: { variant_id: string; quantity: number; cost: number }[]
  paid: number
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
    fields: ["id", "title", "metadata", "manage_inventory", "product.title", "inventory_items.inventory.location_levels.stocked_quantity"],
    filters: { id: input.items.map((i) => i.variant_id) },
  })
  const variants = new Map((data as any[]).map((v) => [v.id, v]))
  const lines = input.items.map((i) => {
    const v = variants.get(i.variant_id)
    if (!v) throw new MedusaError(MedusaError.Types.NOT_FOUND, "A product on this purchase no longer exists")
    const onShelf = v.manage_inventory ? ((v.inventory_items || []) as any[]).flatMap((ii) => ii.inventory?.location_levels || []).reduce((s: number, l: any) => s + Number(l.stocked_quantity || 0), 0) : 0
    return { ...i, title: (v.product?.title || v.title) as string, stock: Math.max(0, onShelf) + i.quantity, average: averageCost(onShelf, costOf(v), i.quantity, i.cost) }
  })
  const total = purchaseTotal(lines)
  if (input.paid > total) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The amount paid is more than the purchase total")

  // the purchase is saved first: if a stock update then fails, the record of what arrived is not lost
  const purchase = await kc(container).createPurchases({
    supplier: input.supplier.trim(), bought_on: input.bought_on, invoice_no: input.invoice_no || null,
    items: lines.map((l) => ({ variant_id: l.variant_id, title: l.title, quantity: l.quantity, cost: l.cost })) as any,
    total, paid: input.paid, note: input.note || null, created_by: staffId || null,
  } as any)
  for (const l of lines) {
    await setStock(container, l.variant_id, l.stock)
    await setCost(container, l.variant_id, l.average)
  }
  return purchase
}

/** Purchases of one month, newest first, plus what is still owed to each supplier (over all time). */
export async function listPurchases(container: MedusaContainer, month?: string) {
  const m = /^\d{4}-\d{2}$/.test(String(month)) ? String(month) : dhakaDay(new Date()).slice(0, 7)
  const service = kc(container)
  const purchases = await service.listPurchases({ bought_on: { $gte: `${m}-01`, $lte: `${m}-31` } } as any, { order: { bought_on: "DESC", created_at: "DESC" }, take: 1000 })
  // ponytail: adds up every purchase ever made to find what is owed; fine to a few thousand, then keep a running balance
  const all = await service.listPurchases({}, { select: ["supplier", "total", "paid"], take: 10000 })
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

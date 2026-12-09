import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { isCounterOrder } from "./counter-rules"
import { dhakaMidnight } from "./dates"
import { countsAsSale } from "./finance"
import { readOrders } from "./order-feed"
import { stageOf, type Stage } from "./order-lifecycle"
import { metaOf } from "./order-meta"
import { placeOf, thanaOf } from "./order-places"
import { graphAll } from "./read-all"

/**
 * Admin > Order map: website orders by district (and, for Dhaka city, by thana) over a period, with how many were cancelled
 * before shipping, returned by the courier, delivered, cash on delivery or prepaid, and what sold most there. Counter sales
 * have no address and are left out. The numbers use the shop's own rules: `stageOf` for where an order is, and a sale is an
 * order that was neither cancelled nor returned. Pure part (`orderMapReport`), checked by __tests__/order-map.unit.spec.ts.
 */

export type MapOrder = {
  district: string | null
  thana: string | null
  inside_dhaka: boolean
  stage: Stage
  total: number
  sale: boolean
  prepaid: boolean
  /** the order's lines: product title, top-level category name, quantity */
  lines: { title: string; category: string | null; quantity: number }[]
}

export type Stat = {
  orders: number
  sales: number
  /** orders that stayed (not cancelled, not returned) */
  kept: number
  cancelled: number
  returned: number
  delivered: number
  /** still on the way: pending, confirmed, booked, in transit */
  open: number
  cod: number
  prepaid: number
  /** % of all orders cancelled before shipping */
  cancel_rate: number
  /** % of the parcels that reached an end (delivered or returned) that came back */
  return_rate: number
  /** % of all orders delivered */
  delivered_rate: number
  /** sales / kept orders, whole taka */
  average: number
  top_categories: { name: string; count: number }[]
  top_products: { title: string; quantity: number }[]
}

type Acc = { s: Omit<Stat, "cancel_rate" | "return_rate" | "delivered_rate" | "average" | "top_categories" | "top_products">; cats: Map<string, number>; prods: Map<string, number> }
const acc = (): Acc => ({ s: { orders: 0, sales: 0, kept: 0, cancelled: 0, returned: 0, delivered: 0, open: 0, cod: 0, prepaid: 0 }, cats: new Map(), prods: new Map() })
const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0)
const top = <K extends string>(m: Map<string, number>, key: K, n = 3) =>
  [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n).map(([name, v]) => ({ [key]: name, [key === "name" ? "count" : "quantity"]: v })) as any[]

function add(a: Acc, o: MapOrder) {
  const s = a.s
  s.orders++
  if (o.stage === "cancelled") s.cancelled++
  else if (o.stage === "returned") s.returned++
  else if (o.stage === "delivered") s.delivered++
  else s.open++
  if (o.prepaid) s.prepaid++
  else s.cod++
  if (o.sale) { s.kept++; s.sales += o.total }
  const seen = new Set<string>()
  for (const l of o.lines) {
    a.prods.set(l.title, (a.prods.get(l.title) || 0) + l.quantity)
    // a category counts once per order: "how many orders had something from it"
    if (l.category && !seen.has(l.category)) { seen.add(l.category); a.cats.set(l.category, (a.cats.get(l.category) || 0) + 1) }
  }
}

function done(a: Acc): Stat {
  const s = a.s
  return {
    ...s,
    sales: Math.round(s.sales * 100) / 100,
    cancel_rate: pct(s.cancelled, s.orders),
    return_rate: pct(s.returned, s.delivered + s.returned),
    delivered_rate: pct(s.delivered, s.orders),
    average: s.kept ? Math.round(s.sales / s.kept) : 0,
    top_categories: top(a.cats, "name"),
    top_products: top(a.prods, "title"),
  }
}

/** Orders grouped by district, Dhaka city by thana, and the whole period; places are listed most orders first. */
export function orderMapReport(orders: MapOrder[]) {
  const all = acc(), city = acc(), unknown = acc(), otherArea = acc()
  const districts = new Map<string, Acc>(), thanas = new Map<string, Acc>()
  for (const o of orders) {
    add(all, o)
    if (!o.district) { add(unknown, o); continue }
    add(districts.get(o.district) || districts.set(o.district, acc()).get(o.district)!, o)
    if (o.inside_dhaka) {
      add(city, o)
      if (o.thana) add(thanas.get(o.thana) || thanas.set(o.thana, acc()).get(o.thana)!, o)
      else add(otherArea, o)
    }
  }
  const list = (m: Map<string, Acc>) => [...m].map(([name, a]) => ({ name, ...done(a) })).sort((a, b) => b.orders - a.orders || a.name.localeCompare(b.name))
  return {
    total: done(all),
    districts: list(districts),
    /** orders whose address names no district (old or free-typed addresses) */
    unknown: done(unknown),
    dhaka: { inside: done(city), thanas: list(thanas), /** inside Dhaka, but the area typed matched no known neighbourhood */ other: done(otherArea) },
  }
}

export const MAP_DAYS = [7, 30, 90, 365] as const

/** The report for the last `days` Dhaka days; `category` (a top-level category id) keeps only orders with something from it. */
export async function loadOrderMap(container: MedusaContainer, days: number, category: string | null) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const [orders, products, cats] = await Promise.all([
    readOrders(container, {
      fields: ["id", "total", "status", "metadata", "shipping_address.city", "shipping_address.address_1", "shipping_address.address_2", "fulfillments.delivered_at", "items.product_id", "items.product_title", "items.title", "items.quantity"],
      filters: { created_at: { $gte: dhakaMidnight(days - 1) } },
    }),
    graphAll(query, { entity: "product", fields: ["id", "categories.id", "categories.parent_category_id"] }),
    graphAll(query, { entity: "product_category", fields: ["id", "name", "parent_category_id", "rank"] }),
  ])
  // each product's top-level category (a sub category counts for its parent, the way the shop shows them)
  const catById = new Map(cats.data.map((c: any) => [c.id, c]))
  const topOf = (id: string) => { const c: any = catById.get(id); return c?.parent_category_id || id }
  const productCat = new Map<string, string>()
  for (const p of products.data as any[]) { const c = (p.categories || [])[0]; if (c) productCat.set(p.id, topOf(c.id)) }
  const nameOf = (id: string | undefined) => (id ? ((catById.get(id) as any)?.name as string) || null : null)

  const rows: MapOrder[] = []
  for (const o of orders as any[]) {
    if (isCounterOrder(o)) continue
    const items = (o.items || []) as any[]
    if (category && !items.some((i) => productCat.get(i.product_id) === category)) continue
    const a = o.shipping_address || {}
    const place = placeOf(a.city)
    const stage = stageOf(o)
    rows.push({
      district: place.district, inside_dhaka: place.inside_dhaka,
      thana: place.inside_dhaka ? thanaOf(a.address_2, a.address_1) : null,
      stage, total: Number(o.total) || 0, sale: countsAsSale(o) && stage !== "returned",
      prepaid: metaOf(o).kc_payment === "prepaid",
      lines: items.map((i) => ({ title: i.product_title || i.title || "?", category: nameOf(productCat.get(i.product_id)), quantity: Number(i.quantity) || 0 })),
    })
  }
  const categories = (cats.data as any[]).filter((c) => !c.parent_category_id).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)).map((c) => ({ id: c.id, name: c.name }))
  return { days, category, categories, ...orderMapReport(rows) }
}

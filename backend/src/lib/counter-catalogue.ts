import { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { ContainerRegistrationKeys, QueryContext } from "@medusajs/framework/utils"
import { regionFor } from "./bundles"
import { graphAll } from "./read-all"
import { byEngine, engineSearch } from "./search-engine"
import { soundsLike } from "./sound-alike"
import { getTax, listProductTax } from "./tax"
import { batchesSince, recentPurchaseBatches } from "./batches"
import { dhakaDay } from "./dates"
import { tillExpiry, validExpiry } from "./expiry"

export type CounterItem = {
  variant_id: string; product_id: string; title: string; variant_title: string | null; sku: string | null; barcode: string | null
  thumbnail: string | null; price: number; was: number; available: number | null
  // percent of sales tax on this product (the shop's rate, or the product's own); 0 when the shop charges none
  tax_rate: number
  // the soonest date still on the shelf, when it has passed or is within 90 days (the bag warns; it never refuses)
  expiry: { month: string; state: "expired" | "soon" } | null
}

const VARIANT_FIELDS = [
  "id", "title", "sku", "barcode", "manage_inventory", "allow_backorder",
  "inventory_items.required_quantity", "inventory_items.inventory.location_levels.available_quantity",
  "inventory_items.inventory.location_levels.stocked_quantity",
  "product.id", "product.title", "product.thumbnail", "product.status", "product.metadata",
  "calculated_price.*",
]

/** Pieces on the shelf (stocked, reservations not taken off), or null when the product's stock is not counted. */
const stockedOf = (v: any): number | null => v.manage_inventory
  ? Math.min(...((v.inventory_items || []) as any[]).map((ii) => Math.floor(((ii.inventory?.location_levels || []) as any[]).reduce((s, l) => s + Number(l.stocked_quantity || 0), 0) / Math.max(1, Number(ii.required_quantity) || 1))), Infinity)
  : null

/** How many products a name search shows. */
export const SEARCH_SHOWN = 8

/** Pure: the first `n` rows, and whether there were more than that (the search asks for one extra to know). */
export const firstOf = <T,>(rows: T[], n: number): { rows: T[]; more: boolean } => ({ rows: rows.slice(0, n), more: rows.length > n })

export async function pricedVariants(container: MedusaContainer, filters: Record<string, unknown>, take: number): Promise<CounterItem[]> {
  const region = await regionFor(container)
  // no region is a failure, not "no products": it used to answer an empty list, and the till said "No product found" for a product that exists
  if (!region) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The shop's region is not set up, so prices cannot be read. Tell the owner.")
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "variant",
    fields: VARIANT_FIELDS,
    filters,
    pagination: { take },
    context: { calculated_price: QueryContext({ region_id: region.id, currency_code: region.currency_code }) },
  })
  const tax = await getTax(container)
  const own = new Map(tax.on ? (await listProductTax(container)).map((p) => [p.product_id, p.rate]) : [])
  const batches = await recentPurchaseBatches(container).catch(() => new Map())
  const today = dhakaDay(new Date())
  return (data as any[])
    .filter((v) => v.product?.status === "published")
    .map((v) => {
      // units on the shelf; null when the product's stock is not tracked
      const available = v.manage_inventory && !v.allow_backorder
        ? Math.min(
            ...((v.inventory_items || []) as any[]).map((ii) =>
              Math.floor(((ii.inventory?.location_levels || []) as any[]).reduce((s, l) => s + Number(l.available_quantity || 0), 0) / Math.max(1, Number(ii.required_quantity) || 1))
            ),
            Infinity
          )
        : null
      return {
        variant_id: v.id, product_id: v.product.id, title: v.product.title,
        // imported products have one variant named after the product; only a real choice (size, flavour) is worth showing
        variant_title: ["Default variant", "Default", v.product.title].includes(v.title) ? null : v.title,
        sku: v.sku, barcode: v.barcode, thumbnail: v.product.thumbnail,
        price: Number(v.calculated_price?.calculated_amount ?? 0), was: Number(v.calculated_price?.original_amount ?? 0),
        available: available === Infinity ? null : available,
        tax_rate: tax.on ? own.get(v.product.id) ?? tax.rate : 0,
        expiry: tillExpiry(stockedOf(v), batchesSince(batches.get(v.id), v.product.metadata?.kc_expiry_at), validExpiry(v.product.metadata?.kc_expiry) ? v.product.metadata.kc_expiry : null, today),
      }
    })
}

/** A scanned or typed code that matches a barcode or SKU exactly wins; otherwise products are searched by name. */
export async function findCounterItems(container: MedusaContainer, q: string) {
  const code = q.trim()
  if (!code) return { exact: false, more: false, items: [] as CounterItem[] }
  const exact = await pricedVariants(container, { $or: [{ barcode: code }, { ean: code }, { upc: code }, { sku: code }] }, 5)
  if (exact.length) return { exact: true, more: false, items: exact }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  // the ordinary search also reads descriptions, so ask for plenty and put the products whose NAME matches first. Elasticsearch, when the shop
  // runs it (ELASTICSEARCH_URL), is asked at the same time: it forgives a misspelt name ("omega3 fsh oil") and its best matches go first;
  // what SQL found is kept after them, so the engine only ever adds to what the till finds. Off or not answering: the SQL search alone.
  const [{ data: products }, hits] = await Promise.all([
    query.graph({ entity: "product", fields: ["id", "title", "variants.id"], filters: { q: code, status: "published" } as any, pagination: { take: 100 } }),
    engineSearch(code, 100),
  ])
  const words = code.toLowerCase().split(/\s+/)
  const named = (p: { title: string }) => words.every((w) => p.title.toLowerCase().includes(w))
  let found = [...(products as any[])].sort((a, b) => Number(named(b)) - Number(named(a)))
  const extra = (hits || []).filter((id) => !found.some((p) => p.id === id))
  if (extra.length) {
    const { data } = await query.graph({ entity: "product", fields: ["id", "title", "variants.id"], filters: { id: extra, status: "published" } as any })
    found = [...found, ...(data as any[])]
  }
  found = byEngine(found, hits, (p) => p.id)
  // a name typed in Bangla, or nothing under that spelling: go by how the name sounds
  if (!found.length || /[\u0980-\u09FF]/.test(code)) {
    const { data: all } = await graphAll(query, { entity: "product", fields: ["id", "title", "variants.id"], filters: { status: "published" } })
    const bySound = soundsLike(code, all as any[])
    const first = new Set(bySound.map((p) => p.id))
    found = [...bySound, ...found.filter((p) => !first.has(p.id))]
  }
  // one more than shown is kept, so the till can say there are more instead of silently showing the first 8 (a cashier could not find the 9th)
  const { rows: shownProducts, more } = firstOf(found, SEARCH_SHOWN)
  const ids = shownProducts.flatMap((p) => (p.variants || []).map((v: any) => v.id))
  const items = ids.length ? await pricedVariants(container, { id: ids }, 40) : []
  // keep the order the products were found in (the closest sound first)
  const at = new Map(shownProducts.map((p, i) => [p.id, i]))
  return { exact: false, more, items: items.sort((a, b) => (at.get(a.product_id) ?? 0) - (at.get(b.product_id) ?? 0)) }
}

/** Products for the till's grid: one category (or all), alphabetical, a page at a time. */
export async function listCounterItems(container: MedusaContainer, opts: { category_id?: string; offset?: number; limit?: number }) {
  const take = Math.min(opts.limit || 40, 100)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products, metadata } = await query.graph({
    entity: "product",
    fields: ["id", "variants.id"],
    filters: { status: "published", ...(opts.category_id ? { categories: { id: opts.category_id } } : {}) } as any,
    pagination: { take, skip: opts.offset || 0, order: { title: "ASC" } },
  })
  const ids = (products as any[]).flatMap((p) => (p.variants || []).map((v: any) => v.id))
  const items = ids.length ? await pricedVariants(container, { id: ids }, 400) : []
  // the variant query returns in its own order; put the tiles back in alphabetical order
  items.sort((a, b) => a.title.localeCompare(b.title))
  return { items, count: metadata?.count ?? items.length, offset: opts.offset || 0, limit: take }
}

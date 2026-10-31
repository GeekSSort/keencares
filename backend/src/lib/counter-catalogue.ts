import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, QueryContext } from "@medusajs/framework/utils"
import { regionFor } from "./bundles"
import { getTax, listProductTax } from "./tax"

export type CounterItem = {
  variant_id: string; product_id: string; title: string; variant_title: string | null; sku: string | null; barcode: string | null
  thumbnail: string | null; price: number; was: number; available: number | null
  // percent of sales tax on this product (the shop's rate, or the product's own); 0 when the shop charges none
  tax_rate: number
}

const VARIANT_FIELDS = [
  "id", "title", "sku", "barcode", "manage_inventory", "allow_backorder",
  "inventory_items.required_quantity", "inventory_items.inventory.location_levels.available_quantity",
  "product.id", "product.title", "product.thumbnail", "product.status",
  "calculated_price.*",
]

export async function pricedVariants(container: MedusaContainer, filters: Record<string, unknown>, take: number): Promise<CounterItem[]> {
  const region = await regionFor(container)
  if (!region) return []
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
      }
    })
}

/** A scanned or typed code that matches a barcode or SKU exactly wins; otherwise products are searched by name. */
export async function findCounterItems(container: MedusaContainer, q: string) {
  const code = q.trim()
  if (!code) return { exact: false, items: [] as CounterItem[] }
  const exact = await pricedVariants(container, { $or: [{ barcode: code }, { ean: code }, { upc: code }, { sku: code }] }, 5)
  if (exact.length) return { exact: true, items: exact }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products } = await query.graph({ entity: "product", fields: ["id", "variants.id"], filters: { q: code, status: "published" } as any, pagination: { take: 8 } })
  const ids = (products as any[]).flatMap((p) => (p.variants || []).map((v: any) => v.id))
  return { exact: false, items: ids.length ? await pricedVariants(container, { id: ids }, 40) : [] }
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

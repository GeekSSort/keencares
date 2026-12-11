import { websiteShows } from "./website"
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, QueryContext } from "@medusajs/framework/utils"
import { kc } from "./kc-service"

export type BundleItem = { product_id: string; variant_id: string; quantity: number }
export type PricedLine = BundleItem & {
  title: string
  variant_title: string | null
  handle: string
  thumbnail: string | null
  unit_price: number // normal price
  bundle_unit_price: number // price inside the bundle
  in_stock: boolean
}
export type PricedBundle = {
  id: string
  title: string
  handle: string
  description: string | null
  image: string | null
  badge: string | null
  theme: string
  discount_type: "percent" | "fixed_price"
  discount_value: number
  lines: PricedLine[]
  original_total: number
  bundle_total: number
  saving: number
  saving_percent: number
  available: boolean
}

export const isLive = (b: any, now = new Date()) =>
  b.active && (!b.starts_at || new Date(b.starts_at) <= now) && (!b.ends_at || new Date(b.ends_at) >= now)

/** Adds live prices (for the region) and the per-item bundle price to each bundle. */
export async function priceBundles(container: MedusaContainer, bundles: any[], region: { id: string; currency_code: string }) {
  const variantIds = [...new Set(bundles.flatMap((b) => (b.items as BundleItem[]).map((i) => i.variant_id)))]
  if (!variantIds.length) return []
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: variants } = await query.graph({
    entity: "variant",
    fields: [
      "id", "title", "manage_inventory", "allow_backorder",
      "inventory_items.required_quantity", "inventory_items.inventory.location_levels.available_quantity",
      "product.id", "product.title", "product.handle", "product.thumbnail", "product.status", "product.sales_channels.id",
      "calculated_price.*",
    ],
    filters: { id: variantIds },
    context: { calculated_price: QueryContext({ region_id: region.id, currency_code: region.currency_code }) },
  })
  const byId = Object.fromEntries((variants as any[]).map((v) => [v.id, v]))
  const shows = await websiteShows(container)

  const out: PricedBundle[] = []
  for (const b of bundles) {
    const items = (b.items || []) as BundleItem[]
    const lines = items
      .map((i) => {
        const v = byId[i.variant_id]
        if (!v || v.product?.status !== "published" || !shows(v.product)) return null
        const unit = Number(v.calculated_price?.calculated_amount ?? 0)
        const qty = Math.max(1, Number(i.quantity) || 1)
        const available = Math.min(
          ...((v.inventory_items || []) as any[]).map((ii) =>
            Math.floor(
              ((ii.inventory?.location_levels || []) as any[]).reduce((s, l) => s + Number(l.available_quantity || 0), 0) /
                Math.max(1, Number(ii.required_quantity) || 1)
            )
          ),
          Infinity
        )
        const inStock = !v.manage_inventory || v.allow_backorder || available >= qty
        return {
          product_id: v.product.id, variant_id: v.id, quantity: qty,
          title: v.product.title, variant_title: v.title === "Default variant" || v.title === "Default" ? null : v.title,
          handle: v.product.handle, thumbnail: v.product.thumbnail, unit_price: unit, bundle_unit_price: unit, in_stock: inStock,
        } as PricedLine
      })
      .filter((l): l is PricedLine => !!l)
    if (lines.length < 2 || lines.length !== items.length) continue // a product was removed, unpublished or hidden from the website
    const original = lines.reduce((s, l) => s + l.unit_price * l.quantity, 0)
    if (!original) continue
    const factor =
      b.discount_type === "fixed_price"
        ? Math.min(1, Number(b.discount_value) / original)
        : Math.max(0, 1 - Math.min(90, Number(b.discount_value)) / 100)
    for (const l of lines) l.bundle_unit_price = Math.round(l.unit_price * factor)
    const total = lines.reduce((s, l) => s + l.bundle_unit_price * l.quantity, 0)
    out.push({
      id: b.id, title: b.title, handle: b.handle, description: b.description, image: b.image, badge: b.badge, theme: b.theme || "green",
      discount_type: b.discount_type, discount_value: Number(b.discount_value),
      lines, original_total: original, bundle_total: total, saving: original - total,
      saving_percent: Math.round(((original - total) / original) * 100),
      available: lines.every((l) => l.in_stock),
    })
  }
  return out
}

export async function liveBundles(container: MedusaContainer, filter: { product_id?: string; handle?: string; id?: string } = {}) {
  const all = await kc(container).listBundles(
    { active: true, ...(filter.handle ? { handle: filter.handle } : {}), ...(filter.id ? { id: filter.id } : {}) },
    { order: { rank: "ASC", created_at: "DESC" }, take: 200 }
  )
  return all.filter(
    (b: any) => isLive(b) && (!filter.product_id || (b.items as BundleItem[]).some((i) => i.product_id === filter.product_id))
  )
}

export async function regionFor(container: MedusaContainer, regionId?: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "region",
    fields: ["id", "currency_code"],
    ...(regionId ? { filters: { id: regionId } } : {}),
  })
  return data[0] as { id: string; currency_code: string } | undefined
}

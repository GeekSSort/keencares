import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { productFacts } from "./ad-events"
import { fastList, type FastProduct } from "./fast-catalog"
import { cleanDescription, validGtin } from "./feed-text"
import { graphAll } from "./read-all"
import { storefrontUrl } from "./urls"

/**
 * The product feed for Meta's catalogue (Commerce Manager: dynamic product ads, Advantage+ catalogue ads) and Google Merchant Center
 * (Shopping ads, Performance Max): one row per variant, `id` = the variant id, the same id every website and server event sends as
 * content_ids / item_id, so an ad can show the exact product a shopper looked at. Prices, sale prices and stock come from the fast
 * catalogue read (the same numbers the website shows); a product hidden from the website is not in it. Prescription-only and sensitive
 * products (`kc_ad_sensitive`, Sexual Wellness) are left out: both platforms refuse them, and an ad for them would reveal a condition.
 * Served at GET /feeds/catalog (api/feeds/catalog), built at most every 30 minutes. Pure parts tested in __tests__/catalog-feed.unit.spec.ts.
 */
export type Extra = {
  id: string; description?: string | null; metadata?: Record<string, unknown> | null
  categories?: { handle?: string | null; name?: string | null; parent_category_id?: string | null }[] | null
  collection?: { title?: string | null } | null
  images?: { url?: string | null }[] | null
  variants?: { id: string; title?: string | null; sku?: string | null; barcode?: string | null; ean?: string | null; upc?: string | null }[] | null
}

export const FEED_COLUMNS = [
  "id", "item_group_id", "title", "description", "availability", "condition", "price", "sale_price", "link", "image_link",
  "additional_image_link", "brand", "gtin", "product_type", "custom_label_0", "custom_label_1",
] as const
export type FeedRow = Record<(typeof FEED_COLUMNS)[number], string>

const plain = (s?: string | null) =>
  (s || "").replace(/<[^>]+>/g, " ").replace(/[*_#>`]+/g, "").replace(/\s+/g, " ").trim()
const money = (n: number) => `${n.toFixed(2)} BDT`
const gtin = (v: { barcode?: string | null; ean?: string | null; upc?: string | null }) => validGtin(v.ean, v.upc, v.barcode)

export function feedRows(products: FastProduct[], extras: Map<string, Extra>, shopUrl: string): FeedRow[] {
  const rows: FeedRow[] = []
  for (const p of products) {
    const x = extras.get(p.id)
    if (!x || p.restricted || p.intimate || productFacts(x).sensitive) continue
    const photos = [p.thumbnail, ...(x.images || []).map((i) => i.url)].filter((u, i, a): u is string => !!u && /^https?:\/\//.test(u) && a.indexOf(u) === i)
    if (!photos.length) continue
    const cats = x.categories || []
    const top = cats.find((c) => c?.name && !c.parent_category_id) || cats.find((c) => c?.name)
    const sub = cats.find((c) => c?.name && c.parent_category_id)
    const several = p.variants.length > 1
    for (const v of p.variants) {
      if (v.price == null) continue
      const vx = (x.variants || []).find((y) => y.id === v.id) || { id: v.id }
      const sale = v.original_price != null && v.original_price > v.price
      const vTitle = several && vx.title && !/^default/i.test(vx.title) ? ` - ${vx.title}` : ""
      rows.push({
        id: v.id,
        item_group_id: p.id,
        title: `${p.title}${vTitle}`.slice(0, 150),
        description: (cleanDescription(plain(x.description)) || p.title).slice(0, 5000),
        availability: v.in_stock ? "in stock" : "out of stock",
        condition: "new",
        price: money(sale ? v.original_price! : v.price),
        sale_price: sale ? money(v.price) : "",
        link: `${shopUrl}/products/${p.handle}${several ? `?v_id=${v.id}` : ""}`,
        image_link: photos[0],
        additional_image_link: photos.slice(1, 11).join(","),
        brand: (x.collection?.title || p.collection?.title || "KeenCares").slice(0, 70),
        // empty when no genuine barcode is typed in. Never add identifier_exists=no for that: Google wants "no" only when the maker gave the
        // product no barcode at all, and these are branded products whose barcode is just not in the admin yet
        gtin: gtin(vx),
        product_type: [top?.name, sub?.name].filter(Boolean).join(" > "),
        custom_label_0: top?.name || "",
        custom_label_1: sale ? "on_sale" : "regular",
      })
    }
  }
  return rows
}

const cell = (s: string) => (/[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s)
export const toCsv = (rows: FeedRow[]) => [FEED_COLUMNS.join(","), ...rows.map((r) => FEED_COLUMNS.map((c) => cell(r[c] || "")).join(","))].join("\n") + "\n"

let cache: { at: number; csv: string; count: number } | null = null

export async function catalogFeed(container: MedusaContainer): Promise<{ csv: string; count: number }> {
  if (cache && Date.now() - cache.at < 30 * 60_000) return cache
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const db = container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const { data: regions } = await query.graph({ entity: "region", fields: ["id", "currency_code"] })
  const region = (regions as { id: string; currency_code: string }[]).find((r) => r.currency_code === "bdt") || (regions as any[])[0]
  if (!region) throw new Error("No region")
  // the shop's channel (the first one, lib/website.ts): a product hidden from the website is in it no more
  const { data: channels } = await query.graph({ entity: "sales_channel", fields: ["id"], pagination: { take: 1, order: { created_at: "ASC" } } })
  const channel = (channels as { id: string }[]).map((c) => c.id)
  const products: FastProduct[] = []
  for (let offset = 0; offset < 20_000; offset += 100) {
    const page = await fastList(db, { region_id: region.id, limit: 100, offset, order: "newest" }, channel)
    products.push(...page.products)
    if (page.products.length < 100) break
  }
  const extras = new Map<string, Extra>()
  const ids = products.map((p) => p.id)
  for (let i = 0; i < ids.length; i += 200) {
    const { data } = await graphAll(query, {
      entity: "product",
      fields: ["id", "description", "metadata", "categories.handle", "categories.name", "categories.parent_category_id", "collection.title", "images.url", "variants.id", "variants.title", "variants.sku", "variants.barcode", "variants.ean", "variants.upc"],
      filters: { id: ids.slice(i, i + 200) },
    })
    for (const p of data as Extra[]) extras.set(p.id, p)
  }
  const rows = feedRows(products, extras, storefrontUrl())
  cache = { at: Date.now(), csv: toCsv(rows), count: rows.length }
  return cache
}

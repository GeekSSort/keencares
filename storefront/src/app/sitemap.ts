import { MetadataRoute } from "next"
import { getBaseURL } from "@lib/util/env"
import { publicPath } from "@lib/util/country-path"
import { isSafeHandle } from "@lib/util/safe-handle"
import { UTILITY_PRODUCT_HANDLES, hasRealName, sitemapSlug } from "@lib/util/seo"

/**
 * Built on request and kept in memory for an hour. The first version went through `sdk.client.fetch` (which reads the shopper's locale
 * cookie), so Next treated the route as dynamic and rebuilt it, product page after product page in a row, on EVERY request: 12 to 23
 * seconds each time on the live shop, for the file a search engine reads first. Now the pages of products are asked for together, with
 * a plain `fetch` that reads no cookie, and the finished list is reused for an hour; after that the old list is served while a new one is
 * built in the background, so nobody waits for it. A list built while the shop could not be reached (no products) is never kept.
 */
export const dynamic = "force-dynamic"

const cc = process.env.NEXT_PUBLIC_DEFAULT_REGION || "bd"
const TTL = 60 * 60 * 1000
const API = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""

async function get<T>(path: string, query: Record<string, string | number>): Promise<T | null> {
  try {
    const qs = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)]))
    const r = await fetch(`${API}${path}?${qs}`, { headers: { "x-publishable-api-key": KEY }, cache: "no-store", signal: AbortSignal.timeout(15_000) })
    return r.ok ? ((await r.json()) as T) : null
  } catch {
    return null
  }
}

type Product = { handle: string; title?: string; updated_at?: string; collection?: { handle: string } | null }

async function allProducts(): Promise<Product[]> {
  const page = (offset: number) => get<{ products: Product[]; count: number }>("/store/products", { limit: 100, offset, fields: "handle,title,updated_at,collection.handle" })
  const first = await page(0)
  if (!first) return []
  const rest = await Promise.all(Array.from({ length: Math.max(0, Math.ceil(first.count / 100) - 1) }, (_, i) => page((i + 1) * 100)))
  return [...first.products, ...rest.flatMap((r) => r?.products ?? [])]
}

async function build(): Promise<{ list: MetadataRoute.Sitemap; complete: boolean }> {
  const base = getBaseURL() + publicPath(cc, "").replace(/^\/$/, "")
  const [products, cats, blog, brands, offers, winterTag] = await Promise.all([
    allProducts(),
    get<{ product_categories: { handle: string; updated_at?: string }[] }>("/store/product-categories", { limit: 100, fields: "handle,updated_at" }),
    get<{ posts: { slug: string; updated_at?: string; published_at?: string }[] }>("/store/blog-posts", { limit: 200 }),
    get<{ collections: { handle: string }[] }>("/store/collections", { limit: 200, fields: "handle" }),
    get<{ offers: { handle: string }[] }>("/store/kc/offers", {}), // the offer pages that are live now (admin Offer pages)
    get<{ product_tags: { id: string }[] }>("/store/product-tags", { value: "winter", fields: "id" }), // /winter is a page only while products carry the tag
  ])
  // a brand page is listed when its address is safe to publish and it holds products: an empty one is a thin page, and a handle with a
  // space or a leading slash ("21st Century", "/Himalaya") answered 404
  const brandProducts = new Map<string, number>()
  for (const p of products) if (p.collection?.handle) brandProducts.set(p.collection.handle, (brandProducts.get(p.collection.handle) ?? 0) + 1)
  const liveBrands = (brands?.collections ?? []).filter((c) => isSafeHandle(c.handle) && (brandProducts.get(c.handle) ?? 0) > 0)
  const info = ["about", "contact", "faq", "delivery", "returns", "terms", "privacy", "blog", "bundles", "store", "categories", "brands"]
  const list: MetadataRoute.Sitemap = [
    // Google ignores changefreq and priority, so they are not written
    { url: base },
    ...info.map((p) => ({ url: `${base}/${p}` })),
    ...((winterTag?.product_tags?.length ?? 0) > 0 ? [{ url: `${base}/winter` }] : []),
    ...(cats?.product_categories ?? []).map((c) => ({ url: `${base}/categories/${c.handle}`, lastModified: c.updated_at })),
    ...liveBrands.map((c) => ({ url: `${base}/collections/${c.handle}` })),
    ...(offers?.offers ?? []).map((o) => ({ url: `${base}/offers/${o.handle}` })),
    ...products.filter((p) => !UTILITY_PRODUCT_HANDLES.includes(p.handle) && hasRealName(p.title)).map((p) => ({ url: `${base}/products/${p.handle}`, lastModified: p.updated_at })),
    ...(blog?.posts ?? []).map((p) => ({ url: `${base}/blog/${sitemapSlug(p.slug)}`, lastModified: p.updated_at || p.published_at })),
  ]
  return { list, complete: products.length > 0 && !!cats && !!blog }
}

let kept: { at: number; list: MetadataRoute.Sitemap } | null = null
let building: Promise<MetadataRoute.Sitemap> | null = null

function refresh(): Promise<MetadataRoute.Sitemap> {
  building ??= build()
    .then(({ list, complete }) => {
      if (complete) kept = { at: Date.now(), list }
      return list
    })
    .finally(() => {
      building = null
    })
  return building
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (kept) {
    if (Date.now() - kept.at > TTL) void refresh() // serve the old list now, build the new one meanwhile
    return kept.list
  }
  return refresh()
}

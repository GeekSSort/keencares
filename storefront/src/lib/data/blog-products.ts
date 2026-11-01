"use server"

import { linkedProductHandles, productTerms, rankProductsForPost } from "@lib/util/blog-products"
import { searchScore } from "@lib/util/search-rank"
import { HttpTypes } from "@medusajs/types"
import type { BlogPost } from "./blog"
import { listProducts } from "./products"

const inStock = (p: HttpTypes.StoreProduct) =>
  !!p.variants?.some((v: any) => !v.manage_inventory || v.allow_backorder || (v.inventory_quantity ?? 0) > 0)
const restricted = (p: HttpTypes.StoreProduct) => p.metadata?.kc_restricted === true || p.metadata?.kc_restricted === "true"
const intimate = (p: HttpTypes.StoreProduct) => !!p.categories?.some((c) => c.handle === "sexual-wellness")

/**
 * The products a reader can buy for this article, best first: the ones it links to, then the ones whose name fits its topics.
 * Only products that are in stock, have a photo and are not prescription-only; intimate products are never suggested on their own.
 */
export async function productsForPost(post: Pick<BlogPost, "title" | "tags" | "content">, countryCode: string, max = 3): Promise<HttpTypes.StoreProduct[]> {
  const ok = (p: HttpTypes.StoreProduct) => !!p.thumbnail && inStock(p) && !restricted(p)
  const handles = linkedProductHandles(post.content ?? "").slice(0, 6)
  const linked = handles.length
    ? (await listProducts({ countryCode, queryParams: { handle: handles, limit: 12 } }).catch(() => ({ response: { products: [] as HttpTypes.StoreProduct[] } }))).response.products
    : []
  const picked = handles.map((h) => linked.find((p) => p.handle === h)).filter((p): p is HttpTypes.StoreProduct => !!p && ok(p))
  if (picked.length >= max) return picked.slice(0, max)

  const terms = productTerms(post, 4)
  const pools = await Promise.all(
    terms.map((q) => listProducts({ countryCode, queryParams: { q, limit: 20 } }).then((r) => r.response.products).catch(() => [] as HttpTypes.StoreProduct[]))
  )
  const seen = new Set(picked.map((p) => p.id))
  const pool = pools.flat().filter((p) => (seen.has(p.id) ? false : (seen.add(p.id), true))).filter((p) => ok(p) && !intimate(p))
  return [...picked, ...rankProductsForPost(pool, terms, searchScore)].slice(0, max)
}

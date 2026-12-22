import { sdk } from "@lib/config"
import { isSafeHandle } from "@lib/util/safe-handle"
import { getCacheOptions } from "./cookies"
import type { BrandRow } from "@lib/util/brand-index"

type P = { collection?: { handle: string; title: string } | null }

/**
 * Every brand (a collection) that holds at least one product, with how many. Read from the products, 100 at a time, asking only for the
 * brand: an empty brand is not a page worth listing, and a handle with a space or a slash cannot be opened (see isSafeHandle).
 * Kept for five minutes, like the other shared lists.
 */
export async function listBrands(): Promise<BrandRow[]> {
  const next = { ...(await getCacheOptions("products")), revalidate: 300 }
  const page = (offset: number) =>
    sdk.client.fetch<{ products: P[]; count: number }>("/store/products", { query: { limit: 100, offset, fields: "collection.handle,collection.title" }, next, cache: "force-cache" })
  const first = await page(0)
  const rest = await Promise.all(Array.from({ length: Math.max(0, Math.ceil(first.count / 100) - 1) }, (_, i) => page((i + 1) * 100)))
  const byHandle = new Map<string, BrandRow>()
  for (const p of [...first.products, ...rest.flatMap((r) => r.products)]) {
    const c = p.collection
    if (!c || !isSafeHandle(c.handle) || !c.title) continue
    byHandle.set(c.handle, { handle: c.handle, title: c.title, count: (byHandle.get(c.handle)?.count ?? 0) + 1 })
  }
  return [...byHandle.values()]
}

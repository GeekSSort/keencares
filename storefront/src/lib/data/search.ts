import { convertToLocale } from "@lib/util/money"
import { getProductPrice } from "@lib/util/get-product-price"
import { rankBySearch } from "@lib/util/search-rank"
import { FastHit, searchHits, searchable, SEARCH_ROWS, type SearchHit } from "@lib/util/search-hits"
import { getRegion } from "./regions"
import { listProducts } from "./products"

export type { SearchHit }

const API = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""
/** every match the fast route gives in one answer; the rows are the best-named of them */
const POOL = 100

const format = (amount: number, currency_code: string) => convertToLocale({ amount, currency_code })

/**
 * The search box's rows (read by `GET /api/search`, app/api/search/route.ts). Not a server action on purpose: Next runs a page's server actions
 * one at a time, so while a shopper typed, each search waited behind the one before it, and an old one could not be called off.
 *
 * The matches come from the backend's fast catalogue route with `q` (one SQL query with Medusa's own search rule, cached 60 s; see
 * backend/src/lib/fast-catalog.ts), not from `/store/products?q=`, whose price work made a new word take 0.5 to 2 s on the live shop. Same
 * products as before; the rows are now picked from every match (up to 100) instead of the first 40 Medusa listed, so a product whose name
 * fits is no longer left out when the word is also in many descriptions. If the fast route cannot answer, Medusa is asked as before.
 */
export async function searchProducts(q: string, countryCode: string): Promise<SearchHit[]> {
  const query = q.trim()
  if (!searchable(query)) return []
  const region = await getRegion(countryCode)
  if (!region) throw new Error("The shop's region could not be loaded")

  try {
    const qs = new URLSearchParams({ region_id: region.id, q: query, limit: String(POOL) })
    const res = await fetch(`${API}/store/fast-products?${qs}`, {
      headers: { "x-publishable-api-key": KEY },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(8_000),
    })
    if (!res.ok) throw new Error(`fast-products answered ${res.status}`)
    const { products } = (await res.json()) as { products: FastHit[] }
    return searchHits(products, query, format)
  } catch (e) {
    console.warn(`[search] the fast search failed, asking Medusa: ${(e as Error).message}`)
  }

  // the old way: Medusa's own list, 40 matches, the 6 whose name fits best
  const { response } = await listProducts({
    countryCode,
    queryParams: { q: query, limit: 40, fields: "id,handle,title,thumbnail,*collection,*variants.calculated_price" },
  })
  return rankBySearch(response.products, query)
    .slice(0, SEARCH_ROWS)
    .map((p) => ({
      id: p.id,
      handle: p.handle,
      title: p.title,
      thumbnail: p.thumbnail,
      brand: p.collection?.title,
      price: getProductPrice({ product: p }).cheapestPrice?.calculated_price,
    }))
}

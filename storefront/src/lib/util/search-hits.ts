import { rankBySearch } from "./search-rank.ts"

/** One row of the search box's list. */
export type SearchHit = {
  id: string
  handle: string
  title: string
  thumbnail: string | null
  brand?: string
  price?: string
}

/** How many rows the search box lists. */
export const SEARCH_ROWS = 6

/** A product as the backend's fast catalogue route (`GET /store/fast-products`) gives it: only what a row reads. */
export type FastHit = {
  id: string
  handle: string
  title: string
  thumbnail: string | null
  collection: { title: string } | null
  /** the cheapest variant's price, whole taka; null when no variant has one */
  price: number | null
  currency_code: string | null
}

/**
 * The rows for a search: the products whose name fits best first (Medusa returns matches in no useful order), at most SEARCH_ROWS. A price
 * shows only when there is one above zero, as `getProductPrice` did for the same rows. `format` is `convertToLocale` (passed in so this file
 * stays free of imports that a plain Node check cannot load).
 */
export function searchHits(products: FastHit[], q: string, format: (amount: number, currency: string) => string): SearchHit[] {
  return rankBySearch(products, q)
    .slice(0, SEARCH_ROWS)
    .map((p) => ({
      id: p.id,
      handle: p.handle,
      title: p.title,
      thumbnail: p.thumbnail,
      brand: p.collection?.title || undefined,
      price: p.price && p.currency_code ? format(p.price, p.currency_code) : undefined,
    }))
}

/** A search is worth asking for from two letters on (the box says nothing below that). */
export const searchable = (q: string) => q.trim().length >= 2

/** The address the search box asks: same for every shopper, so the browser may keep the answer for a minute. */
export function searchUrl(q: string, countryCode: string): string {
  return `/api/search?${new URLSearchParams({ q: q.trim(), cc: countryCode })}`
}

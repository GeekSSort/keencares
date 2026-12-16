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

/** Search starts at the first letter typed: the rows follow every letter (the shop owner's wish, 16 Dec 2026). */
export const searchable = (q: string) => q.trim().length >= 1

/**
 * How long the box waits after a key before it asks. Short, so the rows follow the typing letter by letter; not zero, so a burst of keys
 * sends one question, not one per key (a question for a word typed past is called off anyway).
 */
export const SEARCH_DELAY_MS = 90

/** The same search however it was typed ("Vitamin  C" and "vitamin c"): the key of the box's memory of answers. */
export const searchKey = (q: string) => q.trim().toLowerCase().replace(/\s+/g, " ")

/**
 * A small memory of answers, newest last: going back over letters already typed shows their rows at once, with no question asked. An answer
 * is forgotten after `ttlMs` (two minutes, like the server's own minute plus the browser's), so a price in the list cannot stay old for long.
 */
export function answerMemory<T>(max = 60, ttlMs = 120_000, now: () => number = Date.now) {
  const map = new Map<string, { v: T; at: number }>()
  return {
    get(q: string): T | undefined {
      const k = searchKey(q)
      const hit = map.get(k)
      if (!hit) return undefined
      map.delete(k)
      if (now() - hit.at > ttlMs) return undefined
      map.set(k, hit)
      return hit.v
    },
    set(q: string, v: T) {
      const k = searchKey(q)
      map.delete(k)
      map.set(k, { v, at: now() })
      while (map.size > max) map.delete(map.keys().next().value as string)
    },
  }
}

/** The address the search box asks: same for every shopper, so the browser may keep the answer for a minute. */
export function searchUrl(q: string, countryCode: string): string {
  return `/api/search?${new URLSearchParams({ q: q.trim(), cc: countryCode })}`
}

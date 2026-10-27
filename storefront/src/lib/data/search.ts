"use server"

import { getProductPrice } from "@lib/util/get-product-price"
import { rankBySearch } from "@lib/util/search-rank"
import { listProducts } from "./products"

export type SearchHit = {
  id: string
  handle: string
  title: string
  thumbnail: string | null
  brand?: string
  price?: string
}

/** Instant search for the header box. */
export async function searchProducts(q: string, countryCode: string): Promise<SearchHit[]> {
  const query = q.trim()
  if (query.length < 2) return []
  const { response } = await listProducts({
    countryCode,
    queryParams: {
      q: query,
      // Medusa returns matches unranked, so take a wider pool and keep the 6 whose name fits best
      limit: 40,
      fields: "id,handle,title,thumbnail,*collection,*variants.calculated_price",
    },
  }).catch(() => ({ response: { products: [] } }))

  return rankBySearch(response.products, query).slice(0, 6).map((p) => ({
    id: p.id,
    handle: p.handle,
    title: p.title,
    thumbnail: p.thumbnail,
    brand: p.collection?.title,
    price: getProductPrice({ product: p }).cheapestPrice?.calculated_price,
  }))
}

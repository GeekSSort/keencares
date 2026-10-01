"use server"

import { getProductPrice } from "@lib/util/get-product-price"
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
      limit: 6,
      fields: "id,handle,title,thumbnail,*collection,*variants.calculated_price",
    },
  }).catch(() => ({ response: { products: [] } }))

  return response.products.map((p) => ({
    id: p.id,
    handle: p.handle,
    title: p.title,
    thumbnail: p.thumbnail,
    brand: p.collection?.title,
    price: getProductPrice({ product: p }).cheapestPrice?.calculated_price,
  }))
}

"use server"

import { sdk } from "@lib/config"
import { rankBySearch } from "@lib/util/search-rank"
import { sortProducts } from "@lib/util/sort-products"
import { HttpTypes } from "@medusajs/types"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { getAuthHeaders, getCacheOptions } from "./cookies"
import { getRegion, retrieveRegion } from "./regions"

export const listProducts = async ({
  pageParam = 1,
  queryParams,
  countryCode,
  regionId,
}: {
  pageParam?: number
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductListParams
  countryCode?: string
  regionId?: string
}): Promise<{
  response: { products: HttpTypes.StoreProduct[]; count: number }
  nextPage: number | null
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductListParams
}> => {
  if (!countryCode && !regionId) {
    throw new Error("Country code or region ID is required")
  }

  const limit = queryParams?.limit || 12
  const _pageParam = Math.max(pageParam, 1)
  const offset = _pageParam === 1 ? 0 : (_pageParam - 1) * limit

  let region: HttpTypes.StoreRegion | undefined | null

  if (countryCode) {
    region = await getRegion(countryCode)
  } else {
    region = await retrieveRegion(regionId!)
  }

  // no region = the backend could not be asked (or the country is unknown): that is a failure, not "no products". It used to answer an empty
  // list, so an outage drew an empty shop with HTTP 200 that Cloudflare could keep.
  if (!region) throw new Error("The shop's region could not be loaded")

  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("products")),
    // Stock and prices change in the admin and at the shop counter, which cannot clear this cache.
    // A minute keeps "in stock" honest without hitting the backend on every view.
    revalidate: 60,
  }

  return sdk.client
    .fetch<{ products: HttpTypes.StoreProduct[]; count: number }>(
      `/store/products`,
      {
        method: "GET",
        query: {
          limit,
          offset,
          region_id: region?.id,
          fields:
            "*variants.calculated_price,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder,*variants.images,+metadata,+tags,*collection,*categories",
          ...queryParams,
        },
        headers,
        next,
        cache: "force-cache",
      }
    )
    .then(({ products, count }) => {
      const nextPage = count > offset + limit ? pageParam + 1 : null

      return {
        response: {
          products,
          count,
        },
        nextPage: nextPage,
        queryParams,
      }
    })
}

/**
 * This will fetch 100 products to the Next.js cache and sort them based on the sortBy parameter.
 * It will then return the paginated products based on the page and limit parameters.
 */
export const listProductsWithSort = async ({
  page = 0,
  queryParams,
  sortBy = "created_at",
  countryCode,
}: {
  page?: number
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductParams
  sortBy?: SortOptions
  countryCode: string
}): Promise<{
  response: { products: HttpTypes.StoreProduct[]; count: number }
  nextPage: number | null
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductParams
}> => {
  const limit = queryParams?.limit || 12

  // The whole list is read (100 at a time, up to MAX_LISTED) so a sort or a search sees every product and the shopper can scroll
  // to the last one; the backend's own page is only 100 long.
  const BATCH = 100
  const MAX_LISTED = 1000
  let products: HttpTypes.StoreProduct[] = []
  let count = 0
  for (let batch = 1; products.length < MAX_LISTED; batch++) {
    const r = await listProducts({ pageParam: batch, queryParams: { ...queryParams, limit: BATCH }, countryCode })
    products = products.concat(r.response.products)
    count = r.response.count
    if (!r.response.products.length || products.length >= count) break
  }

  // a search keeps the shopper's price sort, but "Latest" (the default) gives way to the best match
  const sorted = sortProducts(products, sortBy)
  const q = (queryParams as { q?: string } | undefined)?.q
  const sortedProducts = q && sortBy === "created_at" ? rankBySearch(sorted, q) : sorted

  const pageParam = (page - 1) * limit

  const nextPage = count > pageParam + limit ? pageParam + limit : null

  const paginatedProducts = sortedProducts.slice(pageParam, pageParam + limit)

  return {
    response: {
      products: paginatedProducts,
      count,
    },
    nextPage,
    queryParams,
  }
}

/**
 * Every product that matches `queryParams`, a hundred at a time (the catalogue pages filter and sort in the browser, so they need the
 * whole list, not one page). Stops at `max` so a very big list cannot make the page heavy; a shorter list than `max` is complete.
 */
export const listEveryProduct = async ({
  countryCode,
  queryParams,
  max = 300,
}: {
  countryCode: string
  queryParams?: HttpTypes.FindParams & HttpTypes.StoreProductListParams
  max?: number
}): Promise<HttpTypes.StoreProduct[]> => {
  const all: HttpTypes.StoreProduct[] = []
  for (let page = 1; all.length < max; page++) {
    const { response, nextPage } = await listProducts({ pageParam: page, countryCode, queryParams: { ...queryParams, limit: 100 } })
    all.push(...response.products)
    if (!nextPage || !response.products.length) break
  }
  return all.slice(0, max)
}

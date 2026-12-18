"use server"

import { sdk } from "@lib/config"
import { rankBySearch } from "@lib/util/search-rank"
import { sortProducts } from "@lib/util/sort-products"
import { HttpTypes } from "@medusajs/types"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { getAuthHeaders, getCacheOptions } from "./cookies"
import { getRegion, retrieveRegion } from "./regions"
import { engineMatches } from "./search-matches"

/**
 * What Medusa is asked for. A list of 100 products with `*categories`, `*collection`, the variants' images and the tags was 479 KB and about
 * 900 ms on the live shop; the cards read only a category's id, handle and name, a collection's id, title and handle, and no tags or variant
 * pictures (those are the product page's: gallery by variant). Without the whole objects the same list was 125 KB and about 600 ms (measured live
 * 27 Nov 2026; the same day the full list took 1,433 ms on a slower moment). Plain consts: a "use server" file may only export async functions.
 *
 * (`categories.id,categories.handle` returns NO categories at all in Medusa v2's store API, only `*categories` does, whole objects: that is why the
 * category part stays heavy. Measured live: 100 products 479 KB / ~1.3 s with the old list, 231 KB / ~0.6 s with this one.)
 *
 * FIELDS_LIST is an EXPLICIT list on purpose, and complete: the moment a field is named without a `+` or `*` Medusa stops adding its defaults
 * (id, handle, title, thumbnail ...), so a list that names only the relations returns products with no title and no picture. Anything a card,
 * rail, tab, the hero, the catalogue filters or the shelf reads from a product in a list must be named here; the product page asks for
 * FIELDS_ONE. Checked on the live API on 27 Nov 2026 against the old list for all 370 products: handle, title, subtitle, thumbnail, created_at,
 * metadata, images, collection, categories, and every variant's id, title, sku, options, stock flags and prices were identical (0 differences);
 * the storefront's smoke, category, search, bag and checkout specs show names, prices and pictures from these lists.
 */
const FIELDS_ONE =
  "*variants.calculated_price,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder,*variants.images,+metadata,+tags,*collection,*categories"
const FIELDS_LIST =
  "id,handle,title,subtitle,thumbnail,created_at,collection_id,metadata,images.id,images.url,collection.id,collection.title,collection.handle,*categories,variants.id,variants.title,variants.sku,variants.manage_inventory,variants.allow_backorder,variants.inventory_quantity,variants.options.id,variants.options.value,variants.options.option_id,*variants.calculated_price"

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

  // one product (its page, its buy box) gets everything; a list of products (cards, rails, the catalogue read) gets what a card reads
  const single = !!queryParams?.handle || (Array.isArray(queryParams?.id) ? queryParams.id.length === 1 : typeof queryParams?.id === "string")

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
          fields: single ? FIELDS_ONE : FIELDS_LIST,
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

  // a shop with Elasticsearch: the results page lists what the search box does, misspellings forgiven. Without it, Medusa's `q` as before.
  const q = (queryParams as { q?: string } | undefined)?.q
  const matches = q ? await engineMatches(q, countryCode) : null
  let asked = queryParams as Record<string, unknown> | undefined
  if (matches) {
    const { q: _words, ...rest } = asked || {}
    asked = { ...rest, id: matches }
  }

  for (let batch = 1; products.length < MAX_LISTED; batch++) {
    const r = await listProducts({ pageParam: batch, queryParams: { ...asked, limit: BATCH }, countryCode })
    products = products.concat(r.response.products)
    count = r.response.count
    if (!r.response.products.length || products.length >= count) break
  }

  // a search keeps the shopper's price sort, but "Latest" (the default) gives way to the best match
  if (matches) products.sort((a, b) => matches.indexOf(a.id) - matches.indexOf(b.id))
  const sorted = matches && sortBy === "created_at" ? products : sortProducts(products, sortBy)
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

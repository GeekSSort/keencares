/**
 * The way back to Medusa. When the fast query, or anything it needs, fails, the route asks Medusa's own Store API (`/store/products`) over the
 * loopback address of this same server and gives the answer in the same shape. It is also what the comparison test treats as the truth.
 *
 * Slower and heavier than the fast query, by design: it is the general-purpose path, used only when the fast one cannot answer.
 */
import { timeoutSignal } from "./http-timeout"
import { FastList, FastParams, FastProduct, shapeProduct, variantInStock } from "./fast-catalog"

const FIELDS = [
  "id", "handle", "title", "thumbnail", "+metadata", "*collection", "*categories",
  "*variants.calculated_price", "+variants.inventory_quantity", "+variants.manage_inventory", "+variants.allow_backorder",
].join(",")

type MedusaVariant = {
  id: string
  manage_inventory?: boolean
  allow_backorder?: boolean
  inventory_quantity?: number | null
  calculated_price?: { calculated_amount?: number | null; original_amount?: number | null; currency_code?: string | null } | null
}
export type MedusaProduct = {
  id: string
  handle: string
  title: string
  thumbnail?: string | null
  metadata?: Record<string, unknown> | null
  collection?: { id: string; title: string; handle: string } | null
  categories?: { handle: string }[] | null
  variants?: MedusaVariant[] | null
}

/** A Medusa product in the fast route's shape (pure). */
export function fromMedusa(p: MedusaProduct): FastProduct {
  const variants = (p.variants || []).map((v) => ({
    id: v.id,
    price: v.calculated_price?.calculated_amount ?? null,
    original_price: v.calculated_price?.original_amount ?? null,
    in_stock: variantInStock({ manage_inventory: v.manage_inventory, allow_backorder: v.allow_backorder, quantity: v.inventory_quantity }),
  }))
  const restricted = p.metadata?.kc_restricted === true || p.metadata?.kc_restricted === "true"
  return shapeProduct({
    id: p.id,
    handle: p.handle,
    title: p.title,
    thumbnail: p.thumbnail || null,
    collection: p.collection ? { id: p.collection.id, title: p.collection.title, handle: p.collection.handle } : null,
    currency_code: (p.variants || []).map((v) => v.calculated_price?.currency_code).find(Boolean) ?? null,
    restricted,
    intimate: !!p.categories?.some((c) => c.handle === "sexual-wellness"),
    variants,
  })
}

const base = () => `http://127.0.0.1:${process.env.PORT || 9000}`

async function get<T>(path: string, query: URLSearchParams, key: string): Promise<T> {
  const res = await fetch(`${base()}${path}?${query}`, { headers: { "x-publishable-api-key": key }, signal: timeoutSignal(10_000) })
  if (!res.ok) throw new Error(`${path} answered ${res.status}`)
  return (await res.json()) as T
}

/** Medusa's list for the same parameters, in the fast route's shape. Throws when Medusa cannot answer. */
export async function medusaList(p: FastParams, key: string): Promise<FastList> {
  const q = new URLSearchParams({ region_id: p.region_id, limit: String(p.limit), offset: String(p.offset), fields: FIELDS, order: p.order === "title" ? "title" : "-created_at" })
  if (p.handle !== undefined) q.set("handle", p.handle)
  if (p.q !== undefined) q.set("q", p.q)
  for (const id of p.ids ?? []) q.append("id[]", id)
  if (p.collection !== undefined) {
    const { collections } = await get<{ collections: { id: string }[] }>("/store/collections", new URLSearchParams({ handle: p.collection, fields: "id" }), key)
    if (!collections.length) return { products: [], count: 0, limit: p.limit, offset: p.offset }
    q.append("collection_id[]", collections[0].id)
  }
  if (p.category !== undefined) {
    const { product_categories } = await get<{ product_categories: { id: string }[] }>("/store/product-categories", new URLSearchParams({ handle: p.category, fields: "id" }), key)
    if (!product_categories.length) return { products: [], count: 0, limit: p.limit, offset: p.offset }
    q.append("category_id[]", product_categories[0].id)
  }
  const { products, count } = await get<{ products: MedusaProduct[]; count: number }>("/store/products", q, key)
  return { products: products.map(fromMedusa), count, limit: p.limit, offset: p.offset }
}

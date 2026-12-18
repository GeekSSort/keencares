/**
 * What the two fast catalogue routes do: the cached answer, else the fast SQL, else Medusa itself. Read-only; see lib/fast-catalog.ts.
 */
import type { MedusaRequest } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { cachedJson } from "./catalog-cache"
import { FastList, FastParams, MAX_LIMIT, channelsOf, fastList } from "./fast-catalog"
import { medusaList } from "./fast-catalog-fallback"
import { engineSearch, mergeIds } from "./search-engine"

export class UnknownRegion extends Error {
  constructor() {
    super("Unknown region")
  }
}

export type Served =
  | { status: 200; list: FastList; source: "cache" | "built" | "uncached" | "fallback" }
  | { status: 404 | 503; message: string }

/**
 * A search with Elasticsearch on: its matches first, best one first (misspellings forgiven), then whatever SQL alone finds (letters inside a
 * word, which the engine does not). So a search never finds less than without it. With the engine off or silent this is `fastList`.
 */
async function searchList(db: any, p: FastParams, channels: string[]) {
  const hits = await engineSearch(p.q as string, MAX_LIMIT)
  if (!hits) return fastList(db, p, channels)
  const all = { ...p, limit: MAX_LIMIT, offset: 0 }
  const plain = await fastList(db, all, channels)
  if (!plain.regionFound) return plain
  // read through the same SQL, so a product that is hidden, a draft or outside this category drops out
  const found = hits.length ? (await fastList(db, { ...all, q: undefined, ids: hits }, channels)).products : []
  const byId = new Map([...found, ...plain.products].map((x) => [x.id, x]))
  const ids = mergeIds(hits.filter((id) => byId.has(id)), plain.products.map((x) => x.id), MAX_LIMIT)
  return { products: ids.slice(p.offset, p.offset + p.limit).map((id) => byId.get(id)!), count: ids.length, limit: p.limit, offset: p.offset, regionFound: true, engine: true }
}

/** `endpoint` is part of the cache key ("list" or "one"). Never throws. */
export async function serveFast(req: MedusaRequest, endpoint: "list" | "one", p: FastParams): Promise<Served> {
  const channels = channelsOf(req as any)
  try {
    const db = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    const { value, source } = await cachedJson(endpoint, { ...p, channels }, async () => {
      // a search is ordered best match first; `order=title` or a list of ids is asked for as it is
      const searching = endpoint === "list" && p.q !== undefined && !p.ids && p.order === "newest"
      const r: FastList & { regionFound: boolean } = searching ? await searchList(db, p, channels) : await fastList(db, p, channels)
      if (!r.regionFound) throw new UnknownRegion() // not cached, and not a reason to ask Medusa: it would not know the region either
      return { products: r.products, count: r.count, limit: r.limit, offset: r.offset, ...(r.engine && { engine: true }) } as FastList
    })
    return { status: 200, list: value, source }
  } catch (e) {
    if (e instanceof UnknownRegion) return { status: 404, message: "Region not found" }
    console.log(`[fast-catalog] the fast query failed, asking Medusa instead: ${(e as Error).message}`)
  }
  try {
    const key = String(req.headers["x-publishable-api-key"] || "")
    return { status: 200, list: await medusaList(p, key), source: "fallback" }
  } catch (e) {
    console.log(`[fast-catalog] Medusa could not answer either: ${(e as Error).message}`)
    return { status: 503, message: "The catalogue is not available right now" }
  }
}

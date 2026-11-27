/**
 * What the two fast catalogue routes do: the cached answer, else the fast SQL, else Medusa itself. Read-only; see lib/fast-catalog.ts.
 */
import type { MedusaRequest } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { cachedJson } from "./catalog-cache"
import { FastList, FastParams, channelsOf, fastList } from "./fast-catalog"
import { medusaList } from "./fast-catalog-fallback"

export class UnknownRegion extends Error {
  constructor() {
    super("Unknown region")
  }
}

export type Served =
  | { status: 200; list: FastList; source: "cache" | "built" | "uncached" | "fallback" }
  | { status: 404 | 503; message: string }

/** `endpoint` is part of the cache key ("list" or "one"). Never throws. */
export async function serveFast(req: MedusaRequest, endpoint: "list" | "one", p: FastParams): Promise<Served> {
  const channels = channelsOf(req as any)
  try {
    const db = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
    const { value, source } = await cachedJson(endpoint, { ...p, channels }, async () => {
      const r = await fastList(db, p, channels)
      if (!r.regionFound) throw new UnknownRegion() // not cached, and not a reason to ask Medusa: it would not know the region either
      return { products: r.products, count: r.count, limit: r.limit, offset: r.offset } as FastList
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

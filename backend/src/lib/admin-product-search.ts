import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { engineSearch, mergeIds } from "./search-engine"

/**
 * The admin's product searches use the search engine (Elasticsearch, when ELASTICSEARCH_URL is set), like the till and Inventory:
 * a misspelt or half-remembered name ("omga fsh oil", "minoxidl") still finds the product. This covers Medusa's own GET
 * /admin/products?q= (the Products page, Medusa's product pickers, Discount codes, Bundles) and our own GET /admin/kc/product-search
 * (the in-browser pickers: offer pages, categories, brands, ad pages).
 *
 * The matches are the engine's best first, then what Medusa's own search finds that the engine did not (drafts, which the index
 * leaves out, and anything it misses), so the engine only ever adds. With the engine off or not answering, nothing changes.
 */
export const MAX_MATCHES = 200

/** Only these may sit beside the search box for the matches to be shown best first; any other filter (status, a category...) or a column sort leaves the order to Medusa. */
const PLAIN_KEYS = new Set(["q", "limit", "offset", "fields"])

export type SearchPlan = {
  /** the ids Medusa is asked for */
  ids: string[]
  /** best first, paged by us: the page asked for, and the offset and count to report back */
  ranked: { offset: number; count: number; rank: Map<string, number> } | null
}

/**
 * What Medusa's product list is asked for, given the engine's matches and Medusa's own. Pure, tested. With only the search box (and a
 * page), the ids of the page asked for, best first; with any other filter or a sort, every match, and Medusa filters, sorts and pages.
 */
export function planProductSearch(query: Record<string, unknown>, hits: string[], plain: string[]): SearchPlan {
  const all = mergeIds(hits, plain, MAX_MATCHES)
  const plainOnly = Object.keys(query).every((k) => PLAIN_KEYS.has(k))
  if (!plainOnly) return { ids: all, ranked: null }
  const offset = Math.max(0, Math.floor(Number(query.offset) || 0))
  const limit = Math.max(1, Math.floor(Number(query.limit) || 20))
  const page = all.slice(offset, offset + limit)
  return { ids: page, ranked: { offset, count: all.length, rank: new Map(page.map((id, i) => [id, i])) } }
}

/** A page of products in the order of the plan, with the count and offset of the whole search. */
export function rankedBody(body: any, ranked: NonNullable<SearchPlan["ranked"]>) {
  if (!body || !Array.isArray(body.products)) return body
  const products = [...body.products].sort((a: any, b: any) => (ranked.rank.get(a.id) ?? 1e9) - (ranked.rank.get(b.id) ?? 1e9))
  return { ...body, products, count: ranked.count, offset: ranked.offset }
}

/** Medusa's own search over product titles, descriptions and variant codes, as the admin would have run it: ids, newest first. */
export async function plainProductIds(scope: MedusaRequest["scope"], q: string): Promise<string[]> {
  const products = await scope.resolve(Modules.PRODUCT).listProducts({ q } as any, { select: ["id"], take: MAX_MATCHES, order: { created_at: "DESC" } })
  return products.map((p) => p.id)
}

/** The engine's matches and Medusa's for one search, or null when the engine is off or found nothing (then nothing changes). */
export async function adminProductMatches(scope: MedusaRequest["scope"], q: string) {
  const hits = await engineSearch(q, MAX_MATCHES)
  if (!hits?.length) return null
  const plain = await plainProductIds(scope, q).catch(() => [] as string[])
  return { hits, plain }
}

/** Middleware on GET /admin/products. Runs whether Medusa has read the query yet or not (Medusa sorts its own middlewares with ours). */
export async function engineForAdminProducts(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  try {
    const raw = req.query as Record<string, unknown>
    const filters = (req as any).filterableFields as Record<string, unknown> | undefined
    const q = String((filters?.q ?? raw.q) || "").trim()
    if (!q) return next()
    const found = await adminProductMatches(req.scope, q)
    if (!found) return next()
    const plan = planProductSearch(raw, found.hits, found.plain)
    // nothing on this page: an empty page, not "every product"
    const ids = plan.ids.length ? plan.ids : ["none"]
    if (filters) {
      delete filters.q
      filters.id = ids
      const pagination = (req as any).queryConfig?.pagination
      if (plan.ranked && pagination) pagination.skip = 0
    }
    delete raw.q
    raw.id = ids
    if (plan.ranked) raw.offset = "0"
    if (plan.ranked) {
      const ranked = plan.ranked
      const json = res.json.bind(res)
      res.json = ((body: unknown) => json(rankedBody(body, ranked))) as typeof res.json
    }
  } catch (e) {
    console.log(`[search] admin product search fell back to Medusa's own: ${(e as Error).message}`)
  }
  next()
}

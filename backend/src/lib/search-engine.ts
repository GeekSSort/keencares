/**
 * Elasticsearch for the website's search (and the admin's till and Inventory searches), so a misspelt word still finds the product. Optional: with no ELASTICSEARCH_URL, or when it cannot
 * answer, the shop searches with SQL exactly as before (lib/fast-catalog.ts). The index holds only the words to search; price, stock and
 * whether a product is shown are still read from the database, so an index a minute or two old cannot show a hidden product.
 */
import { createHash } from "node:crypto"
import { timeoutSignal } from "./http-timeout"

/** the alias searches ask; each rebuild makes a new index and moves the alias, so a search never sees half an index */
export const INDEX = "kc-products"
const url = () => (process.env.ELASTICSEARCH_URL || "").replace(/\/+$/, "")

export type SearchDoc = { id: string; title: string; subtitle: string; description: string; brand: string; variants: string; codes: string }

export const DOCS_SQL = `
SELECT p.id, p.title, coalesce(p.subtitle, '') AS subtitle, coalesce(p.description, '') AS description, coalesce(c.title, '') AS brand,
       coalesce(string_agg(v.title, ' ' ORDER BY v.id), '') AS variants,
       coalesce(string_agg(concat_ws(' ', v.sku, v.barcode, v.ean, v.upc), ' ' ORDER BY v.id), '') AS codes
  FROM product p
  LEFT JOIN product_collection c ON c.id = p.collection_id AND c.deleted_at IS NULL
  LEFT JOIN product_variant v ON v.product_id = p.id AND v.deleted_at IS NULL
 WHERE p.deleted_at IS NULL AND p.status = 'published'
 GROUP BY p.id, c.title
 ORDER BY p.id`

const text = { type: "text", analyzer: "kc" }
export const INDEX_BODY = {
  settings: {
    number_of_shards: 1,
    number_of_replicas: 0,
    analysis: {
      // "Nature's" and "natures" are the same word to a shopper
      char_filter: { apostrophe: { type: "mapping", mappings: ["\\u0027=>", "\\u2019=>"] } },
      analyzer: {
        kc: { type: "custom", char_filter: ["apostrophe"], tokenizer: "standard", filter: ["lowercase", "asciifolding"] },
        codes: { type: "custom", tokenizer: "whitespace", filter: ["lowercase"] },
      },
    },
  },
  mappings: {
    properties: {
      title: { type: "search_as_you_type", analyzer: "kc" },
      subtitle: text,
      description: text,
      brand: text,
      variants: text,
      codes: { type: "text", analyzer: "codes" },
    },
  },
}

/** The question for a search, or null when there is no word in it. Every word must be found: as its first letters, or misspelt by a letter or two. */
export function searchBody(q: string, size: number) {
  const words = q.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).slice(0, 8)
  if (!words.length) return null
  return {
    size,
    _source: false,
    query: {
      bool: {
        must: words.map((query) => ({
          bool: {
            minimum_should_match: 1,
            should: [
              { multi_match: { query, type: "bool_prefix", operator: "and", fields: ["title^5", "title._2gram", "brand^2", "subtitle", "variants", "codes^3", "description^0.2"] } },
              // misspellings, in the short fields only: in a long description almost any word is one letter from another
              // the first letter may be the wrong one too ("codomo" for Kodomo)
              { multi_match: { query, operator: "and", fields: ["title^3", "brand", "subtitle", "variants"], fuzziness: "AUTO", prefix_length: 0 } },
            ],
          },
        })),
        should: [{ match_phrase_prefix: { title: { query: q, boost: 10 } } }],
      },
    },
  }
}

/** `first` then whatever `rest` adds, each id once */
export const mergeIds = (first: string[], rest: string[], max: number) => [...new Set([...first, ...rest])].slice(0, max)

/**
 * Rows in the engine's order (best match first), then the rows it did not name in the order they came: for the admin's searches (the till,
 * Inventory), where SQL's matches are kept so the engine can only add to what is found, never take away. `hits` null = the engine is off.
 */
export function byEngine<T>(rows: T[], hits: string[] | null, id: (row: T) => string): T[] {
  if (!hits?.length) return rows
  const rank = new Map(hits.map((h, i) => [h, i]))
  const ranked = rows.filter((r) => rank.has(id(r))).sort((a, b) => rank.get(id(a))! - rank.get(id(b))!)
  return [...ranked, ...rows.filter((r) => !rank.has(id(r)))]
}

async function es(method: string, path: string, body?: unknown, ms = 1500): Promise<any> {
  const lines = typeof body === "string"
  const res = await fetch(url() + path, {
    method,
    headers: { "content-type": lines ? "application/x-ndjson" : "application/json" },
    body: body === undefined ? undefined : lines ? body : JSON.stringify(body),
    signal: timeoutSignal(ms),
  })
  if (res.status === 404 && method === "GET") return null
  if (!res.ok) throw new Error(`Elasticsearch ${method} ${path} answered ${res.status}: ${(await res.text()).slice(0, 300)}`)
  return res.json()
}

let warnedAt = 0

/** Product ids, best match first; null when the engine is off or cannot answer (search with SQL instead). Never throws. */
export async function engineSearch(q: string, size = 100): Promise<string[] | null> {
  if (!url()) return null
  const body = searchBody(q, size)
  if (!body) return null
  try {
    const res = await es("POST", `/${INDEX}/_search`, body)
    return (res.hits.hits as { _id: string }[]).map((h) => h._id)
  } catch (e) {
    if (Date.now() - warnedAt > 60_000) {
      warnedAt = Date.now()
      console.log(`[search] Elasticsearch could not answer, searching with SQL instead: ${(e as Error).message}`)
    }
    return null
  }
}

type Db = { raw: (sql: string) => Promise<{ rows: SearchDoc[] }> }

/** Rebuilds the index when a product's words changed since it was built. Returns how many products went in, or null when nothing was done. */
export async function syncIndex(db: Db): Promise<number | null> {
  if (!url()) return null
  const { rows } = await db.raw(DOCS_SQL)
  const hash = createHash("sha1").update(JSON.stringify([INDEX_BODY, rows])).digest("hex")
  const now = await es("GET", `/${INDEX}/_mapping`, undefined, 5000)
  if (now && (Object.values(now)[0] as any)?.mappings?._meta?.hash === hash) return null

  const name = `${INDEX}-${Date.now()}`
  await es("PUT", `/${name}`, { ...INDEX_BODY, mappings: { ...INDEX_BODY.mappings, _meta: { hash } } }, 20_000)
  try {
    for (let i = 0; i < rows.length; i += 500) {
      const lines = rows.slice(i, i + 500).map(({ id, ...doc }) => `${JSON.stringify({ index: { _id: id } })}\n${JSON.stringify(doc)}\n`)
      const res = await es("POST", `/${name}/_bulk?refresh=true`, lines.join(""), 60_000)
      if (res.errors) throw new Error(`Elasticsearch refused some products: ${JSON.stringify(res.items.find((x: any) => x.index.error))?.slice(0, 300)}`)
    }
    // the alias moves and the old indexes (and any left by a failed build) go in one step
    const old: { index: string }[] = (await es("GET", `/_cat/indices/${INDEX}-*?format=json`, undefined, 5000)) || []
    await es("POST", "/_aliases", { actions: [{ add: { index: name, alias: INDEX } }, ...old.filter((o) => o.index !== name).map((o) => ({ remove_index: { index: o.index } }))] }, 20_000)
  } catch (e) {
    await es("DELETE", `/${name}`).catch(() => null)
    throw e
  }
  return rows.length
}

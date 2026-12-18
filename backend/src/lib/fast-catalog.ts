/**
 * The fast catalogue read: one SQL query that gives a page of products with what a product CARD needs (name, photo, collection, the
 * variants' price and whether they are in stock), instead of Medusa's general `/store/products`, which asks seven modules for far more
 * (measured on the live shop: 100 products with the storefront's full field list 899 ms and 479 KB; 100 without prices and stock 252 ms).
 *
 * Read-only, public data only. It never touches a cart, an order, a payment or anything that depends on who is asking, and it does not replace
 * Medusa for any write. The price and stock rules below are a copy of what Medusa's pricing and inventory modules compute for an anonymous
 * shopper in the shop's region; `e2e/tests/api/fast-catalog.spec.ts` compares them with Medusa's own answer for every product, and if
 * that comparison ever fails the route is not to be trusted (the fallback in `fast-catalog-fallback.ts` asks Medusa itself).
 *
 * What the copy covers, and what it deliberately does not:
 *  - a price is a row of `price` for the variant's price set, in the region's currency, with no quantity tier, and either no rules or exactly one
 *    `region_id = this region` rule; a price-list price only when the list is active, inside its dates and has no rules (a list for a customer
 *    group does not apply to a shopper nobody knows). The price list's price wins over the plain one; the plain one is the "was" price,
 *    unless the list is an `override`, which has no "was" price. Anything more exotic is ignored, which is the safe side for an anonymous visitor.
 *  - stock: for a variant that manages inventory, the sum over its inventory items of (stocked - reserved) at the stock locations of the
 *    publishable key's sales channels, divided by the quantity each item is needed for, the smallest across items, rounded down. Read from the
 *    `raw_*` columns, which are the ones Medusa reads (the plain numeric columns can be out of step after a direct SQL edit).
 */
export type FastParams = {
  region_id: string
  limit: number
  offset: number
  collection?: string
  category?: string
  ids?: string[]
  handle?: string
  /** a search, Medusa's `q`: see `searchWhere` */
  q?: string
  order: "newest" | "title"
}

export type ParseResult = { ok: true; value: FastParams } | { ok: false; error: string }

export const MAX_LIMIT = 100
const HANDLE = /^[^\s/?#%\\]{1,200}$/
const SLUG = /^[a-z0-9][a-z0-9-]{0,99}$/
const PRODUCT_ID = /^prod_[A-Za-z0-9]{10,40}$/
const REGION_ID = /^reg_[A-Za-z0-9]{10,40}$/
const MAX_Q = 200

const one = (v: unknown): string | undefined => {
  const x = Array.isArray(v) ? v[0] : v
  return typeof x === "string" && x.trim() !== "" ? x.trim() : undefined
}

/** Reads and checks the query string. Strict: anything not understood is an error (the caller answers 400), never silently ignored. */
export function parseFastParams(query: Record<string, unknown>, opts: { handle?: string } = {}): ParseResult {
  const allowed = new Set(["region_id", "limit", "offset", "collection", "category", "ids", "order", "fields", "currency_code", "q"])
  for (const k of Object.keys(query)) if (!allowed.has(k)) return { ok: false, error: `Unrecognized query parameter: ${k}` }

  const region_id = one(query.region_id)
  if (!region_id || !REGION_ID.test(region_id)) return { ok: false, error: "region_id is required" }

  const num = (name: string, fallback: number, min: number, max: number): number | string => {
    const raw = one(query[name])
    if (raw === undefined) return fallback
    const n = Number(raw)
    if (!Number.isInteger(n) || n < min || n > max) return `${name} must be a whole number from ${min} to ${max}`
    return n
  }
  const limit = num("limit", 12, 1, MAX_LIMIT)
  if (typeof limit === "string") return { ok: false, error: limit }
  const offset = num("offset", 0, 0, 100_000)
  if (typeof offset === "string") return { ok: false, error: offset }

  const collection = one(query.collection)
  if (collection !== undefined && !SLUG.test(collection)) return { ok: false, error: "collection must be a handle" }
  const category = one(query.category)
  if (category !== undefined && !SLUG.test(category)) return { ok: false, error: "category must be a handle" }

  let ids: string[] | undefined
  if (query.ids !== undefined) {
    const list = (Array.isArray(query.ids) ? query.ids : [query.ids]).flatMap((x) => String(x).split(",")).map((x) => x.trim()).filter(Boolean)
    if (!list.length || list.length > MAX_LIMIT || !list.every((x) => PRODUCT_ID.test(x))) return { ok: false, error: `ids must be 1 to ${MAX_LIMIT} product ids` }
    ids = [...new Set(list)]
  }

  const order = one(query.order) ?? "newest"
  if (order !== "newest" && order !== "title") return { ok: false, error: "order must be newest or title" }

  if (opts.handle !== undefined && !HANDLE.test(opts.handle)) return { ok: false, error: "handle is not valid" }

  // the words of a search; blank is no search (as in Medusa, where an empty q filters nothing)
  const rawQ = one(query.q)
  if (rawQ !== undefined && rawQ.length > MAX_Q) return { ok: false, error: `q must be at most ${MAX_Q} characters` }
  const q = rawQ === undefined ? undefined : searchWords(rawQ).join(" ") || undefined

  return { ok: true, value: { region_id, limit, offset, collection, category, ids, handle: opts.handle, q, order } }
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// search

/** The words of a search, split as Medusa splits `q` (on any run of white space). */
export function searchWords(q: string): string[] {
  return q.split(/\s+/).filter(Boolean)
}

/**
 * Medusa's `q` for products, copied (node_modules/@medusajs/utils/dist/dal/mikro-orm/mikro-orm-free-text-search-filter.js with the product
 * module's models, Medusa 2.22): every word must be found, each word anywhere (`ILIKE '%word%'`, case ignored) in the product's title, subtitle
 * or description, or in the title, SKU, barcode, EAN or UPC of one of its variants (not a deleted one). Those are the only fields the product
 * models mark `searchable()`; the collection, categories, tags and type are not searched. Like Medusa the word is put in the pattern as it
 * is: a `%` or `_` typed by the shopper is a wildcard there too. `e2e/tests/api/fast-catalog.spec.ts` compares the matches with Medusa's.
 *
 * No index helps this, and none is needed: a leading `%` rules out a btree, and Postgres does not use a pg_trgm index for an OR that spans
 * the product and its variants (tried on 374 products with 2,500-character descriptions: about 10 ms with or without one).
 */
export function searchWhere(q: string): { sql: string; bindings: string[] } {
  const parts: string[] = []
  const bindings: string[] = []
  for (const word of searchWords(q)) {
    const like = `%${word}%`
    parts.push(`(p.title ILIKE ? OR p.subtitle ILIKE ? OR p.description ILIKE ? OR EXISTS (
        SELECT 1 FROM product_variant sv WHERE sv.product_id = p.id AND sv.deleted_at IS NULL
           AND (sv.title ILIKE ? OR sv.sku ILIKE ? OR sv.barcode ILIKE ? OR sv.ean ILIKE ? OR sv.upc ILIKE ?)))`)
    bindings.push(like, like, like, like, like, like, like, like)
  }
  return { sql: parts.join("\n     AND "), bindings }
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// the query

export type Built = { sql: string; bindings: unknown[] }

/**
 * The price of one variant: the best price that applies, preferring a price list's. `?` is the region id (for the one rule a price may carry).
 * Written once and used twice (calculated, and the plain "was" price).
 */
const priceRows = (listOnly: boolean) => `
      SELECT pr.amount, pr.price_list_id, pl.type AS list_type
        FROM price pr
        LEFT JOIN price_list pl ON pl.id = pr.price_list_id AND pl.deleted_at IS NULL
       WHERE pr.price_set_id = vps.price_set_id
         AND pr.deleted_at IS NULL
         AND pr.currency_code = (SELECT currency_code FROM cur)
         AND pr.min_quantity IS NULL AND pr.max_quantity IS NULL
         AND (pr.rules_count = 0 OR (pr.rules_count = 1 AND EXISTS (
               SELECT 1 FROM price_rule rl
                WHERE rl.price_id = pr.id AND rl.deleted_at IS NULL AND rl.attribute = 'region_id' AND rl.operator = 'eq' AND rl.value = ?)))
         AND ${
           listOnly
             ? "pr.price_list_id IS NULL"
             : `(pr.price_list_id IS NULL OR (pl.id IS NOT NULL AND pl.status = 'active'
                  AND (pl.starts_at IS NULL OR pl.starts_at <= now()) AND (pl.ends_at IS NULL OR pl.ends_at > now()) AND pl.rules_count = 0))`
         }
       ORDER BY (pr.price_list_id IS NOT NULL) DESC, pr.rules_count DESC, pr.amount ASC
       LIMIT 1`

const placeholders = (n: number) => Array(n).fill("?").join(", ")

/**
 * The one query. `channels` are the sales channels of the publishable key (empty = no restriction). Returns one row per product, or a single row
 * with a null product id and the total when the page is empty, so the count is always known.
 */
export function buildListSql(p: FastParams, channels: string[]): Built {
  const bindings: unknown[] = []
  const where: string[] = ["p.deleted_at IS NULL", "p.status = 'published'"]

  bindings.push(p.region_id) // cur
  const baseBindings: unknown[] = []
  if (p.handle !== undefined) { where.push("p.handle = ?"); baseBindings.push(p.handle) }
  if (p.collection !== undefined) {
    where.push("p.collection_id = (SELECT id FROM product_collection WHERE handle = ? AND deleted_at IS NULL)")
    baseBindings.push(p.collection)
  }
  if (p.category !== undefined) {
    where.push(`p.id IN (SELECT x.product_id FROM product_category_product x JOIN product_category c ON c.id = x.product_category_id
                          WHERE c.handle = ? AND c.deleted_at IS NULL)`)
    baseBindings.push(p.category)
  }
  if (p.ids?.length) { where.push(`p.id IN (${placeholders(p.ids.length)})`); baseBindings.push(...p.ids) }
  if (p.q !== undefined) {
    const search = searchWhere(p.q)
    if (search.sql) { where.push(search.sql); baseBindings.push(...search.bindings) }
  }
  if (channels.length) {
    where.push(`EXISTS (SELECT 1 FROM product_sales_channel psc WHERE psc.product_id = p.id AND psc.deleted_at IS NULL AND psc.sales_channel_id IN (${placeholders(channels.length)}))`)
    baseBindings.push(...channels)
  }
  bindings.push(...baseBindings)
  bindings.push(p.limit, p.offset)

  const baseOrder = p.order === "title" ? "lower(title), id" : "created_at DESC, id"
  const outerOrder = p.order === "title" ? "lower(pg.title), pg.id" : "pg.created_at DESC NULLS LAST, pg.id"

  // the variant block: region id for the price rule (calculated, then plain), and the channels for the stock locations
  const channelFilter = channels.length
    ? `AND il.location_id IN (SELECT sl.stock_location_id FROM sales_channel_stock_location sl WHERE sl.deleted_at IS NULL AND sl.sales_channel_id IN (${placeholders(channels.length)}))`
    : ""
  bindings.push(p.region_id, p.region_id)
  if (channels.length) bindings.push(...channels)

  const sql = `
WITH cur AS (
  SELECT currency_code FROM region WHERE id = ? AND deleted_at IS NULL
),
base AS (
  SELECT p.id, p.handle, p.title, p.thumbnail, p.collection_id, p.created_at, p.metadata
    FROM product p
   WHERE ${where.join("\n     AND ")}
),
total AS (SELECT count(*)::int AS n FROM base),
page AS (SELECT * FROM base ORDER BY ${baseOrder} LIMIT ? OFFSET ?)
SELECT total.n AS total,
       EXISTS (SELECT 1 FROM cur) AS region_found,
       (SELECT currency_code FROM cur) AS currency_code,
       pg.id, pg.handle, pg.title, pg.thumbnail,
       col.id AS collection_id, col.title AS collection_title, col.handle AS collection_handle,
       (pg.metadata->>'kc_restricted') IN ('true') AS restricted,
       EXISTS (SELECT 1 FROM product_category_product x JOIN product_category c ON c.id = x.product_category_id
                WHERE x.product_id = pg.id AND c.handle = 'sexual-wellness' AND c.deleted_at IS NULL) AS intimate,
       vars.variants
  FROM total
  LEFT JOIN page pg ON true
  LEFT JOIN product_collection col ON col.id = pg.collection_id AND col.deleted_at IS NULL
  LEFT JOIN LATERAL (
    SELECT COALESCE(json_agg(json_build_object(
             'id', v.id,
             'manage_inventory', v.manage_inventory,
             'allow_backorder', v.allow_backorder,
             'price', calc.amount,
             'original_price', CASE WHEN calc.list_type = 'override' THEN calc.amount ELSE COALESCE(orig.amount, calc.amount) END,
             'quantity', stock.qty
           ) ORDER BY v.variant_rank NULLS LAST, v.id), '[]'::json) AS variants
      FROM product_variant v
      LEFT JOIN product_variant_price_set vps ON vps.variant_id = v.id AND vps.deleted_at IS NULL
      LEFT JOIN LATERAL (${priceRows(false)}) calc ON true
      LEFT JOIN LATERAL (${priceRows(true)}) orig ON true
      LEFT JOIN LATERAL (
        SELECT min(floor(COALESCE(lv.available, 0) / NULLIF(l.required_quantity, 0))) AS qty
          FROM product_variant_inventory_item l
          LEFT JOIN LATERAL (
            SELECT sum((il.raw_stocked_quantity->>'value')::numeric - (il.raw_reserved_quantity->>'value')::numeric) AS available
              FROM inventory_level il
             WHERE il.inventory_item_id = l.inventory_item_id AND il.deleted_at IS NULL ${channelFilter}
          ) lv ON true
         WHERE l.variant_id = v.id AND l.deleted_at IS NULL
      ) stock ON true
     WHERE v.product_id = pg.id AND v.deleted_at IS NULL
  ) vars ON pg.id IS NOT NULL
 ORDER BY ${outerOrder}`
  return { sql, bindings }
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// the answer

export type FastVariant = { id: string; price: number | null; original_price: number | null; in_stock: boolean }

export type FastProduct = {
  id: string
  handle: string
  title: string
  thumbnail: string | null
  collection: { id: string; title: string; handle: string } | null
  variants: FastVariant[]
  /** the cheapest variant's price, and its "was" price */
  price: number | null
  original_price: number | null
  currency_code: string | null
  on_sale: boolean
  /** any variant can be bought */
  in_stock: boolean
  restricted: boolean
  intimate: boolean
  /** the storefront's `isShowable(p)`: a photo, in stock, not prescription-only, not intimate */
  showable: boolean
  /** the same for the Sexual Wellness shelf, which asks for intimate products (`isShowable(p, true)`) */
  showable_intimate: boolean
}

export type FastList = { products: FastProduct[]; count: number; limit: number; offset: number; engine?: boolean }

/** One variant is in stock when it does not count its pieces, may be sold without any, or has some. The storefront's own test. */
export function variantInStock(v: { manage_inventory?: boolean | null; allow_backorder?: boolean | null; quantity?: number | string | null }): boolean {
  return !v.manage_inventory || !!v.allow_backorder || Number(v.quantity ?? 0) > 0
}

type Row = {
  total: number
  region_found: boolean
  currency_code: string | null
  id: string | null
  handle: string
  title: string
  thumbnail: string | null
  collection_id: string | null
  collection_title: string | null
  collection_handle: string | null
  restricted: boolean | null
  intimate: boolean | null
  variants: { id: string; manage_inventory: boolean; allow_backorder: boolean; price: string | number | null; original_price: string | number | null; quantity: string | number | null }[] | null
}

const num = (v: string | number | null | undefined): number | null => (v === null || v === undefined ? null : Number(v))

export function shapeProduct(r: { id: string; handle: string; title: string; thumbnail: string | null; collection: FastProduct["collection"]; currency_code: string | null; restricted: boolean; intimate: boolean; variants: FastVariant[] }): FastProduct {
  const priced = r.variants.filter((v) => v.price !== null).sort((a, b) => (a.price as number) - (b.price as number))
  const cheapest = priced[0]
  const in_stock = r.variants.some((v) => v.in_stock)
  const hasPhoto = !!r.thumbnail
  return {
    id: r.id,
    handle: r.handle,
    title: r.title,
    thumbnail: r.thumbnail,
    collection: r.collection,
    variants: r.variants,
    price: cheapest ? cheapest.price : null,
    original_price: cheapest ? cheapest.original_price : null,
    currency_code: r.currency_code,
    on_sale: !!cheapest && cheapest.original_price !== null && (cheapest.original_price as number) > (cheapest.price as number),
    in_stock,
    restricted: r.restricted,
    intimate: r.intimate,
    showable: hasPhoto && !r.restricted && !r.intimate && in_stock,
    showable_intimate: hasPhoto && !r.restricted && in_stock,
  }
}

/** Rows from `buildListSql` as the route's answer. `regionFound` false means the region id is unknown (the route answers 404). */
export function mapRows(rows: Row[], p: Pick<FastParams, "limit" | "offset">): FastList & { regionFound: boolean } {
  const regionFound = rows.length ? !!rows[0].region_found : false
  const count = rows.length ? Number(rows[0].total) || 0 : 0
  const products = rows
    .filter((r) => r.id)
    .map((r) =>
      shapeProduct({
        id: r.id as string,
        handle: r.handle,
        title: r.title,
        thumbnail: r.thumbnail,
        collection: r.collection_id ? { id: r.collection_id, title: r.collection_title as string, handle: r.collection_handle as string } : null,
        currency_code: r.currency_code,
        restricted: !!r.restricted,
        intimate: !!r.intimate,
        variants: (r.variants || []).map((v) => ({ id: v.id, price: num(v.price), original_price: num(v.original_price), in_stock: variantInStock(v) })),
      })
    )
  return { products, count, limit: p.limit, offset: p.offset, regionFound }
}

/** Channel ids of the publishable key, as the request carries them. */
export function channelsOf(req: { publishable_key_context?: { sales_channel_ids?: string[] } }): string[] {
  const ids = req.publishable_key_context?.sales_channel_ids
  return Array.isArray(ids) ? [...ids].sort() : []
}

type Db = { raw: (sql: string, bindings?: unknown[]) => Promise<{ rows: Row[] }> }

/** Runs the fast query. Throws on any database error (the route then falls back to Medusa). */
export async function fastList(db: Db, p: FastParams, channels: string[]): Promise<FastList & { regionFound: boolean }> {
  const { sql, bindings } = buildListSql(p, channels)
  const { rows } = await db.raw(sql, bindings)
  return mapRows(rows, p)
}

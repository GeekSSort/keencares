import { buildListSql, channelsOf, mapRows, parseFastParams, searchWhere, searchWords, shapeProduct, variantInStock, FastParams } from "../fast-catalog"
import { fromMedusa } from "../fast-catalog-fallback"
import { serveFast } from "../fast-catalog-serve"
import { bumpCatalogVersion, memoryStore, setCatalogStore } from "../catalog-cache"

const REGION = "reg_01ABCDEFGHJKMNPQRSTV"
const PROD = "prod_01ABCDEFGHJKMNPQRSTV"

describe("parseFastParams", () => {
  it("needs a region and gives the defaults", () => {
    expect(parseFastParams({})).toEqual({ ok: false, error: "region_id is required" })
    expect(parseFastParams({ region_id: REGION })).toEqual({ ok: true, value: { region_id: REGION, limit: 12, offset: 0, collection: undefined, category: undefined, ids: undefined, handle: undefined, order: "newest" } })
  })
  it("keeps limit and offset to sane whole numbers", () => {
    for (const bad of [{ limit: "0" }, { limit: "101" }, { limit: "1.5" }, { limit: "abc" }, { offset: "-1" }, { offset: "100001" }]) {
      expect(parseFastParams({ region_id: REGION, ...bad }).ok).toBe(false)
    }
    expect(parseFastParams({ region_id: REGION, limit: "100", offset: "100000" }).ok).toBe(true)
  })
  it("takes handles and ids only in a safe shape", () => {
    expect(parseFastParams({ region_id: REGION, collection: "baby-care" }).ok).toBe(true)
    for (const bad of ["Baby Care", "a;b", "x'--", "../x", "A"]) expect(parseFastParams({ region_id: REGION, collection: bad }).ok).toBe(false)
    expect(parseFastParams({ region_id: REGION, ids: `${PROD},${PROD}` })).toMatchObject({ ok: true, value: { ids: [PROD] } }) // duplicates folded
    expect(parseFastParams({ region_id: REGION, ids: "x" }).ok).toBe(false)
    expect(parseFastParams({ region_id: REGION, ids: Array(101).fill(PROD).map((p, i) => `${p}${i}`).join(",") }).ok).toBe(false)
  })
  it("refuses a parameter it does not know instead of ignoring it", () => {
    expect(parseFastParams({ region_id: REGION, surprise: "1" })).toEqual({ ok: false, error: "Unrecognized query parameter: surprise" })
    expect(parseFastParams({ region_id: REGION, order: "price" }).ok).toBe(false)
    expect(parseFastParams({ region_id: REGION, order: "title" })).toMatchObject({ ok: true, value: { order: "title" } })
  })
  it("accepts the parameters the storefront already sends and ignores their value", () => {
    expect(parseFastParams({ region_id: REGION, fields: "id", currency_code: "bdt" }).ok).toBe(true)
  })
  it("checks a handle", () => {
    expect(parseFastParams({ region_id: REGION }, { handle: "dabur-shilajit-gold-20-capsules" }).ok).toBe(true)
    expect(parseFastParams({ region_id: REGION }, { handle: "a/b" }).ok).toBe(false)
    expect(parseFastParams({ region_id: REGION }, { handle: "x".repeat(201) }).ok).toBe(false)
  })
})

describe("search (Medusa's q)", () => {
  it("takes a search, folds its spaces, and treats a blank one as none", () => {
    expect(parseFastParams({ region_id: REGION, q: "  vitamin   d3 " })).toMatchObject({ ok: true, value: { q: "vitamin d3" } })
    expect(parseFastParams({ region_id: REGION, q: "ভিটামিন" })).toMatchObject({ ok: true, value: { q: "ভিটামিন" } })
    expect(parseFastParams({ region_id: REGION, q: "   " })).toMatchObject({ ok: true, value: { q: undefined } })
    expect(parseFastParams({ region_id: REGION, q: "x".repeat(201) }).ok).toBe(false)
  })
  it("splits words the way Medusa does", () => {
    expect(searchWords(" omega\t3  fish\noil ")).toEqual(["omega", "3", "fish", "oil"])
    expect(searchWords("")).toEqual([])
  })
  it("needs every word, each in any searchable field, and passes the words as values, never as SQL", () => {
    const { sql, bindings } = searchWhere("vitamin c'; drop table product;--")
    expect(sql.split("\n     AND ").length).toBe(5) // five words: vitamin, c';, drop, table, product;--
    expect(count(sql)).toBe(bindings.length)
    expect(bindings.slice(0, 8)).toEqual(Array(8).fill("%vitamin%"))
    expect(bindings).toContain("%c';%")
    expect(sql).not.toContain("drop")
    for (const field of ["p.title", "p.subtitle", "p.description", "sv.title", "sv.sku", "sv.barcode", "sv.ean", "sv.upc"]) expect(sql).toContain(`${field} ILIKE ?`)
    expect(sql).toContain("sv.deleted_at IS NULL")
  })
  it("puts the search with the other filters, before the page", () => {
    const { sql, bindings } = buildListSql({ region_id: REGION, limit: 6, offset: 0, order: "newest", q: "zinc" }, ["sc_1"])
    expect(sql).toContain("p.title ILIKE ?")
    expect(bindings.slice(0, 9)).toEqual([REGION, ...Array(8).fill("%zinc%")])
    expect(bindings.slice(9, 12)).toEqual(["sc_1", 6, 0])
  })
})

const base: FastParams = { region_id: REGION, limit: 12, offset: 0, order: "newest" }
const count = (sql: string) => (sql.match(/\?/g) || []).length

describe("buildListSql", () => {
  const cases: [string, FastParams, string[]][] = [
    ["plain", base, []],
    ["one channel", base, ["sc_1"]],
    ["two channels", base, ["sc_1", "sc_2"]],
    ["a collection", { ...base, collection: "baby-care" }, ["sc_1"]],
    ["a category", { ...base, category: "supplements" }, []],
    ["ids", { ...base, ids: [PROD, PROD + "2", PROD + "3"] }, ["sc_1"]],
    ["a handle", { ...base, handle: "dabur-shilajit", limit: 1 }, ["sc_1"]],
    ["a search of one word", { ...base, q: "vitamin" }, ["sc_1"]],
    ["a search of three words", { ...base, q: "vitamin d3 2000", limit: 100 }, ["sc_1"]],
    ["everything at once", { ...base, collection: "a", category: "b", ids: [PROD], handle: "h", order: "title", limit: 50, offset: 100 }, ["x", "y"]],
  ]
  it.each(cases)("has exactly one value for every ? (%s)", (_n, p, channels) => {
    const { sql, bindings } = buildListSql(p, channels)
    expect(count(sql)).toBe(bindings.length)
  })
  it("puts the values in the order the ? appear: region first, then the filters, then the page, then the price rules and stock", () => {
    const { bindings } = buildListSql({ ...base, collection: "c", category: "k", ids: ["i1", "i2"], handle: "h", limit: 5, offset: 10 }, ["s1"])
    expect(bindings).toEqual([REGION, "h", "c", "k", "i1", "i2", "s1", 5, 10, REGION, REGION, "s1"])
  })
  it("never writes a request value into the SQL text", () => {
    const evil = "x'; DROP TABLE product; --"
    const { sql } = buildListSql({ ...base, handle: evil, collection: evil, category: evil, ids: [evil] }, [evil])
    expect(sql).not.toContain("DROP TABLE")
    expect(sql).not.toContain(evil)
  })
  it("reads only: no write statement in it", () => {
    const { sql } = buildListSql({ ...base, collection: "a" }, ["s"])
    expect(sql).not.toMatch(/\b(insert|update|delete|truncate|drop|alter|create)\b/i)
  })
  it("sorts the way it was asked", () => {
    expect(buildListSql(base, []).sql).toMatch(/ORDER BY created_at DESC, id LIMIT/)
    expect(buildListSql({ ...base, order: "title" }, []).sql).toMatch(/ORDER BY lower\(title\), id LIMIT/)
  })
  it("reads stock from the raw columns, which are the ones Medusa reads", () => {
    const { sql } = buildListSql(base, [])
    expect(sql).toContain("raw_stocked_quantity")
    expect(sql).toContain("raw_reserved_quantity")
    expect(sql).not.toMatch(/il\.stocked_quantity/)
  })
  it("does not restrict stock locations when the key names no channel", () => {
    expect(buildListSql(base, []).sql).not.toContain("sales_channel_stock_location")
    expect(buildListSql(base, ["s"]).sql).toContain("sales_channel_stock_location")
  })
})

describe("variantInStock: the storefront's own test", () => {
  it("is in stock when pieces are not counted, backorder is allowed, or some are left", () => {
    expect(variantInStock({ manage_inventory: false, quantity: 0 })).toBe(true)
    expect(variantInStock({ manage_inventory: true, allow_backorder: true, quantity: 0 })).toBe(true)
    expect(variantInStock({ manage_inventory: true, quantity: 3 })).toBe(true)
    expect(variantInStock({ manage_inventory: true, quantity: "2" })).toBe(true)
  })
  it("is out of stock when counted and none are left, or the count is unknown", () => {
    expect(variantInStock({ manage_inventory: true, quantity: 0 })).toBe(false)
    expect(variantInStock({ manage_inventory: true, quantity: null })).toBe(false)
    expect(variantInStock({ manage_inventory: true, quantity: -1 })).toBe(false)
  })
})

const row = (over: Record<string, unknown> = {}) => ({
  total: 2, region_found: true, currency_code: "bdt",
  id: "prod_1", handle: "one", title: "One", thumbnail: "https://x/1.png",
  collection_id: null, collection_title: null, collection_handle: null, restricted: false, intimate: false,
  variants: [{ id: "var_1", manage_inventory: true, allow_backorder: false, price: "400", original_price: "450", quantity: "5" }],
  ...over,
})

describe("mapRows", () => {
  it("shapes a product: the cheapest variant's price, a sale, stock, and what the storefront shows", () => {
    const out = mapRows([row()] as any, { limit: 12, offset: 0 })
    expect(out.count).toBe(2)
    expect(out.regionFound).toBe(true)
    expect(out.products[0]).toMatchObject({
      id: "prod_1", price: 400, original_price: 450, currency_code: "bdt", on_sale: true, in_stock: true,
      restricted: false, intimate: false, showable: true, showable_intimate: true,
      variants: [{ id: "var_1", price: 400, original_price: 450, in_stock: true }],
    })
  })
  it("knows the total and the region when the page is empty", () => {
    const out = mapRows([row({ id: null, variants: null, total: 29 })] as any, { limit: 5, offset: 500 })
    expect(out).toMatchObject({ products: [], count: 29, regionFound: true, limit: 5, offset: 500 })
  })
  it("says the region is unknown when the query found none", () => {
    expect(mapRows([row({ id: null, variants: null, region_found: false, total: 0 })] as any, base).regionFound).toBe(false)
  })
  it("keeps what is out of stock, prescription-only, intimate or without a photo off the default shelf", () => {
    const outOfStock = row({ variants: [{ id: "v", manage_inventory: true, allow_backorder: false, price: 10, original_price: 10, quantity: 0 }] })
    expect(mapRows([outOfStock] as any, base).products[0]).toMatchObject({ in_stock: false, showable: false, showable_intimate: false })
    expect(mapRows([row({ restricted: true })] as any, base).products[0]).toMatchObject({ showable: false, showable_intimate: false })
    expect(mapRows([row({ intimate: true })] as any, base).products[0]).toMatchObject({ showable: false, showable_intimate: true })
    expect(mapRows([row({ thumbnail: null })] as any, base).products[0]).toMatchObject({ showable: false, showable_intimate: false })
  })
  it("uses the cheapest priced variant for the product's price, and ignores a variant with no price", () => {
    const r = row({ variants: [
      { id: "a", manage_inventory: false, price: 900, original_price: 900, quantity: null },
      { id: "b", manage_inventory: false, price: 500, original_price: 600, quantity: null },
      { id: "c", manage_inventory: false, price: null, original_price: null, quantity: null },
    ] })
    expect(mapRows([r] as any, base).products[0]).toMatchObject({ price: 500, original_price: 600, on_sale: true })
  })
  it("has no price at all when no variant has one", () => {
    expect(mapRows([row({ variants: [{ id: "a", manage_inventory: false, price: null, original_price: null, quantity: null }] })] as any, base).products[0])
      .toMatchObject({ price: null, original_price: null, on_sale: false })
  })
  it("turns a collection into its three fields", () => {
    const out = mapRows([row({ collection_id: "pcol_1", collection_title: "Baby", collection_handle: "baby" })] as any, base)
    expect(out.products[0].collection).toEqual({ id: "pcol_1", title: "Baby", handle: "baby" })
  })
})

describe("the fallback's shape is the same as the fast one's", () => {
  it("gives the same product from Medusa's own fields as from the SQL row", () => {
    const fromRow = mapRows([row({ collection_id: "pcol_1", collection_title: "Baby", collection_handle: "baby" })] as any, base).products[0]
    const fromMedusaProduct = fromMedusa({
      id: "prod_1", handle: "one", title: "One", thumbnail: "https://x/1.png", metadata: {}, categories: [{ handle: "supplements" }],
      collection: { id: "pcol_1", title: "Baby", handle: "baby" },
      variants: [{ id: "var_1", manage_inventory: true, allow_backorder: false, inventory_quantity: 5, calculated_price: { calculated_amount: 400, original_amount: 450, currency_code: "bdt" } }],
    })
    expect(fromMedusaProduct).toEqual(fromRow)
  })
  it("reads the restricted and intimate flags the way the storefront does", () => {
    const p = (metadata: any, handle = "supplements") => fromMedusa({ id: "p", handle: "h", title: "t", thumbnail: "x", metadata, categories: [{ handle }], variants: [{ id: "v", manage_inventory: false }] })
    expect(p({ kc_restricted: true }).restricted).toBe(true)
    expect(p({ kc_restricted: "true" }).restricted).toBe(true)
    expect(p({ kc_restricted: false }).restricted).toBe(false)
    expect(p({}, "sexual-wellness").intimate).toBe(true)
  })
})

describe("channelsOf", () => {
  it("reads the publishable key's sales channels, sorted, and survives a request without them", () => {
    expect(channelsOf({ publishable_key_context: { sales_channel_ids: ["b", "a"] } })).toEqual(["a", "b"])
    expect(channelsOf({})).toEqual([])
  })
})

// ---------------------------------------------------------------------------------------------------------------------------------------
// the route's logic: cache, then SQL, then Medusa

function fakeReq(raw: jest.Mock, key = "pk_test") {
  return { scope: { resolve: () => ({ raw }) }, headers: { "x-publishable-api-key": key }, publishable_key_context: { sales_channel_ids: ["sc_1"] } } as any
}
const medusaAnswer = { products: [{ id: "prod_m", handle: "m", title: "M", thumbnail: "x", metadata: {}, categories: [], variants: [{ id: "v", manage_inventory: false, calculated_price: { calculated_amount: 10, original_amount: 10, currency_code: "bdt" } }] }], count: 1 }

describe("serveFast", () => {
  const realFetch = global.fetch
  beforeEach(() => setCatalogStore(memoryStore()))
  afterEach(() => { global.fetch = realFetch; setCatalogStore(undefined); jest.restoreAllMocks() })

  it("asks the database once and then serves the kept answer", async () => {
    const raw = jest.fn().mockResolvedValue({ rows: [row()] })
    const req = fakeReq(raw)
    const a = await serveFast(req, "list", base)
    const b = await serveFast(req, "list", base)
    expect(a).toMatchObject({ status: 200, source: "built" })
    expect(b).toMatchObject({ status: 200, source: "cache" })
    expect(raw).toHaveBeenCalledTimes(1)
  })

  it("asks the database again once the catalogue version has gone up", async () => {
    const raw = jest.fn().mockResolvedValue({ rows: [row()] })
    const req = fakeReq(raw)
    await serveFast(req, "list", base)
    await bumpCatalogVersion("a price changed")
    const again = await serveFast(req, "list", base)
    expect(again).toMatchObject({ status: 200, source: "built" })
    expect(raw).toHaveBeenCalledTimes(2)
  })

  it("keeps different pages, and different sales channels, apart", async () => {
    const raw = jest.fn().mockResolvedValue({ rows: [row()] })
    await serveFast(fakeReq(raw), "list", base)
    await serveFast(fakeReq(raw), "list", { ...base, offset: 12 })
    expect(raw).toHaveBeenCalledTimes(2)
    const other = fakeReq(raw)
    other.publishable_key_context = { sales_channel_ids: ["sc_other"] }
    await serveFast(other, "list", base)
    expect(raw).toHaveBeenCalledTimes(3)
  })

  it("asks Medusa itself when the fast query fails, and says so", async () => {
    jest.spyOn(console, "log").mockImplementation(() => undefined)
    const raw = jest.fn().mockRejectedValue(new Error("relation does not exist"))
    const calls: string[] = []
    global.fetch = jest.fn(async (url: any, init: any) => {
      calls.push(String(url))
      expect(init.headers["x-publishable-api-key"]).toBe("pk_test")
      return new Response(JSON.stringify(medusaAnswer), { status: 200 })
    }) as any
    const out = await serveFast(fakeReq(raw), "list", base)
    expect(out).toMatchObject({ status: 200, source: "fallback" })
    expect((out as any).list.products[0]).toMatchObject({ id: "prod_m", price: 10, in_stock: true })
    expect(calls[0]).toContain("/store/products?")
    expect(calls[0]).toContain(`region_id=${REGION}`)
  })

  it("does not keep what the fallback answered", async () => {
    jest.spyOn(console, "log").mockImplementation(() => undefined)
    const raw = jest.fn().mockRejectedValue(new Error("down"))
    global.fetch = jest.fn(async () => new Response(JSON.stringify(medusaAnswer), { status: 200 })) as any
    await serveFast(fakeReq(raw), "list", base)
    await serveFast(fakeReq(raw), "list", base)
    expect(raw).toHaveBeenCalledTimes(2) // asked again, nothing was cached
  })

  it("answers 503, not a crash, when Medusa cannot answer either", async () => {
    jest.spyOn(console, "log").mockImplementation(() => undefined)
    const raw = jest.fn().mockRejectedValue(new Error("down"))
    global.fetch = jest.fn(async () => new Response("no", { status: 500 })) as any
    expect(await serveFast(fakeReq(raw), "list", base)).toEqual({ status: 503, message: "The catalogue is not available right now" })
  })

  it("answers 404 for a region nobody has, and does not ask Medusa or keep it", async () => {
    const raw = jest.fn().mockResolvedValue({ rows: [row({ id: null, variants: null, region_found: false, total: 0 })] })
    const fetchMock = jest.fn()
    global.fetch = fetchMock as any
    const req = fakeReq(raw)
    expect(await serveFast(req, "list", base)).toEqual({ status: 404, message: "Region not found" })
    await serveFast(req, "list", base)
    expect(raw).toHaveBeenCalledTimes(2)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("still answers when the cache store is down", async () => {
    setCatalogStore({ get: async () => { throw new Error("down") }, set: async () => { throw new Error("down") }, incr: async () => { throw new Error("down") } })
    const raw = jest.fn().mockResolvedValue({ rows: [row()] })
    expect(await serveFast(fakeReq(raw), "list", base)).toMatchObject({ status: 200, source: "uncached" })
  })
})

describe("shapeProduct", () => {
  it("is on sale only when the was-price is higher", () => {
    const p = (price: number, original: number) => shapeProduct({ id: "p", handle: "h", title: "t", thumbnail: "x", collection: null, currency_code: "bdt", restricted: false, intimate: false, variants: [{ id: "v", price, original_price: original, in_stock: true }] })
    expect(p(100, 100).on_sale).toBe(false)
    expect(p(100, 150).on_sale).toBe(true)
    expect(p(150, 100).on_sale).toBe(false)
  })
})

import { CacheStore, FAST_TTL_SEC, VERSION_KEY, bumpCatalogVersion, cacheKey, cachedJson, catalogVersion, memoryStore, redisStore } from "../catalog-cache"
import { CATALOG_EVENTS } from "../../subscribers/catalog-version"

describe("cache key", () => {
  it("is the same for the same request, whatever the order of its parameters or of a list", () => {
    const a = cacheKey("list", { limit: 12, region_id: "reg_1", ids: ["b", "a"] }, "3")
    const b = cacheKey("list", { ids: ["a", "b"], region_id: "reg_1", limit: 12 }, "3")
    expect(a).toBe(b)
  })
  it("ignores parameters that are empty", () => {
    expect(cacheKey("list", { limit: 12, collection: "", offset: undefined, x: null }, "1")).toBe(cacheKey("list", { limit: 12 }, "1"))
  })
  it("changes with the version, the endpoint and every parameter", () => {
    const base = cacheKey("list", { limit: 12 }, "1")
    expect(cacheKey("list", { limit: 12 }, "2")).not.toBe(base)
    expect(cacheKey("one", { limit: 12 }, "1")).not.toBe(base)
    expect(cacheKey("list", { limit: 24 }, "1")).not.toBe(base)
    expect(base.startsWith("kc:fast:v1:list:")).toBe(true)
  })
})

describe("in-process store", () => {
  it("forgets an entry after its life", async () => {
    let t = 1000
    const s = memoryStore(10, () => t)
    await s.set("k", "v", 60)
    expect(await s.get("k")).toBe("v")
    t += 59_999
    expect(await s.get("k")).toBe("v")
    t += 2
    expect(await s.get("k")).toBeNull()
  })
  it("drops the least recently used when it is full", async () => {
    const s = memoryStore(2)
    await s.set("a", "1", 60)
    await s.set("b", "2", 60)
    await s.get("a") // a is now the most recent
    await s.set("c", "3", 60)
    expect(await s.get("b")).toBeNull()
    expect(await s.get("a")).toBe("1")
    expect(await s.get("c")).toBe("3")
  })
  it("counts up, and a counter does not expire", async () => {
    let t = 0
    const s = memoryStore(10, () => t)
    expect(await s.incr("n")).toBe(1)
    expect(await s.incr("n")).toBe(2)
    t += 10 * 24 * 3600_000
    expect(await s.incr("n")).toBe(3)
  })
})

describe("redis store", () => {
  it("sets with an expiry in seconds", async () => {
    const calls: unknown[][] = []
    const s = redisStore({ get: async () => "x", set: async (...a) => { calls.push(a) }, incr: async () => 7 })
    await s.set("k", "v", 60)
    expect(calls).toEqual([["k", "v", "EX", 60]])
    expect(await s.incr("n")).toBe(7)
  })
})

/** A store that can be told to fail, and counts what it was asked. */
function fakeStore(opts: { failGet?: boolean; failSet?: boolean; failIncr?: boolean } = {}) {
  const data = new Map<string, string>()
  const ttl = new Map<string, number>()
  const s: CacheStore & { data: Map<string, string>; ttl: Map<string, number>; gets: number } = {
    data, ttl, gets: 0,
    async get(k) { s.gets++; if (opts.failGet) throw new Error("down"); return data.get(k) ?? null },
    async set(k, v, t) { if (opts.failSet) throw new Error("down"); data.set(k, v); ttl.set(k, t) },
    async incr(k) { if (opts.failIncr) throw new Error("down"); const n = Number(data.get(k) ?? 0) + 1; data.set(k, String(n)); return n },
  }
  return s
}

describe("cachedJson", () => {
  it("builds once, then serves the kept answer for sixty seconds", async () => {
    const store = fakeStore()
    let built = 0
    const build = async () => { built++; return { n: built } }
    const first = await cachedJson("list", { limit: 12 }, build, { store })
    const second = await cachedJson("list", { limit: 12 }, build, { store })
    expect(first).toEqual({ value: { n: 1 }, source: "built" })
    expect(second).toEqual({ value: { n: 1 }, source: "cache" })
    expect(built).toBe(1)
    expect([...store.ttl.values()]).toEqual([FAST_TTL_SEC])
    expect(FAST_TTL_SEC).toBe(60)
  })

  it("builds again after the catalogue version went up, and never serves the old answer", async () => {
    const store = fakeStore()
    let built = 0
    const build = async () => ({ n: ++built })
    await cachedJson("list", { limit: 12 }, build, { store })
    await bumpCatalogVersion("test", store)
    const after = await cachedJson("list", { limit: 12 }, build, { store })
    expect(after).toEqual({ value: { n: 2 }, source: "built" })
    expect(store.data.get(VERSION_KEY)).toBe("1")
  })

  it("keeps different requests apart", async () => {
    const store = fakeStore()
    const a = await cachedJson("list", { limit: 12 }, async () => "twelve", { store })
    const b = await cachedJson("list", { limit: 24 }, async () => "twenty-four", { store })
    expect([a.value, b.value]).toEqual(["twelve", "twenty-four"])
  })

  it("builds without the cache, and does not fail, when the store is down", async () => {
    const store = fakeStore({ failGet: true })
    const r = await cachedJson("list", {}, async () => "fresh", { store })
    expect(r).toEqual({ value: "fresh", source: "uncached" })
  })

  it("serves the answer even when it cannot be kept", async () => {
    const store = fakeStore({ failSet: true })
    const r = await cachedJson("list", {}, async () => "fresh", { store })
    expect(r.value).toBe("fresh")
  })

  it("does not cache at all when there is no store", async () => {
    let built = 0
    const build = async () => ++built
    expect((await cachedJson("list", {}, build, { store: null })).source).toBe("uncached")
    expect((await cachedJson("list", {}, build, { store: null })).value).toBe(2)
  })

  it("rebuilds when what is kept is not valid JSON", async () => {
    const store = fakeStore()
    await cachedJson("list", {}, async () => "x", { store })
    for (const k of store.data.keys()) if (k.startsWith("kc:fast:")) store.data.set(k, "{not json")
    const r = await cachedJson("list", {}, async () => "y", { store })
    expect(r).toEqual({ value: "y", source: "built" })
  })

  it("makes requests for one key at the same moment share one build", async () => {
    const store = fakeStore()
    let built = 0
    let release: () => void = () => undefined
    const gate = new Promise<void>((r) => { release = r })
    const build = async () => { built++; await gate; return "once" }
    const all = Promise.all([1, 2, 3, 4].map(() => cachedJson("list", { limit: 12 }, build, { store })))
    await new Promise((r) => setTimeout(r, 20))
    release()
    const results = await all
    expect(built).toBe(1)
    expect(results.map((r) => r.value)).toEqual(["once", "once", "once", "once"])
  })

  it("lets a build error reach the caller and keeps nothing", async () => {
    const store = fakeStore()
    await expect(cachedJson("list", {}, async () => { throw new Error("sql failed") }, { store })).rejects.toThrow("sql failed")
    expect([...store.data.keys()].filter((k) => k.startsWith("kc:fast:"))).toEqual([])
  })
})

describe("catalogue version", () => {
  it("starts at 0, and cannot be read from a store that is down", async () => {
    expect(await catalogVersion(fakeStore())).toBe("0")
    expect(await catalogVersion(fakeStore({ failGet: true }))).toBeNull()
    expect(await catalogVersion(null)).toBeNull()
  })
  it("bumping never throws, with a store that is down or no store at all", async () => {
    await expect(bumpCatalogVersion("x", fakeStore({ failIncr: true }))).resolves.toBeUndefined()
    await expect(bumpCatalogVersion("x", null)).resolves.toBeUndefined()
  })
})

describe("what raises the version", () => {
  it("listens to product, price list, inventory and reservation events in both of Medusa's spellings", () => {
    for (const e of [
      "product.updated", "product.product.updated", "product.deleted", "product.product.created",
      "product-variant.updated", "product.product-variant.updated",
      "price-list.updated", "pricing.price-list.created", "pricing.price-list.deleted",
      "inventory-level.updated", "inventory.inventory-level.updated", "inventory.reservation-item.created",
      "order.placed", "order.canceled",
    ]) expect(CATALOG_EVENTS).toContain(e)
  })
  it("names no event twice", () => {
    expect(new Set(CATALOG_EVENTS).size).toBe(CATALOG_EVENTS.length)
  })
})

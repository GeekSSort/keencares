/**
 * The catalogue's read cache and its version number.
 *
 * The fast catalogue routes (`/store/fast-products`) keep their JSON here. A cached answer is stored under a key that contains the
 * **catalogue version**: a whole number in the cache store that goes up every time something that changes what a shopper sees changes
 * (a product, a price or a sale, stock). A changed version means every old key is simply never asked for again, and the cache's own
 * LRU (or its 60 second life) removes it; nothing has to be found and deleted.
 *
 * Three things keep this honest:
 *  - **A short life.** Every answer lives 60 seconds whatever the version says, because a sale that starts or ends on its date changes prices
 *    with no write and so no event, and an event can be lost.
 *  - **It is only a cache.** Any trouble with the store (down, slow, a bad value) means "build the answer", never an error to the shopper, and if
 *    the version cannot be read nothing is cached at all (an unknown version could serve an old answer).
 *  - **Never personal.** Only public catalogue reads go through here; a cart, a customer or a price that depends on who asks must not.
 *
 * The store is a separate Redis (`CACHE_REDIS_URL`, `allkeys-lru`) and not the one the event bus and workflows use (`noeviction`, because a
 * job must never be dropped to make room). With no `CACHE_REDIS_URL` (a laptop) a small in-process store is used.
 */
import { createHash } from "node:crypto"

export interface CacheStore {
  get(key: string): Promise<string | null>
  set(key: string, value: string, ttlSec: number): Promise<void>
  incr(key: string): Promise<number>
}

export const VERSION_KEY = "kc:catalog_version"
export const FAST_TTL_SEC = 60

/** A small LRU with a life per entry, for a single process. */
export function memoryStore(max = 500, now: () => number = Date.now): CacheStore {
  const map = new Map<string, { value: string; until: number }>()
  return {
    async get(key) {
      const hit = map.get(key)
      if (!hit) return null
      if (hit.until <= now()) {
        map.delete(key)
        return null
      }
      map.delete(key) // re-insert: the most recently used goes last
      map.set(key, hit)
      return hit.value
    },
    async set(key, value, ttlSec) {
      map.delete(key)
      map.set(key, { value, until: now() + ttlSec * 1000 })
      while (map.size > max) map.delete(map.keys().next().value as string)
    },
    async incr(key) {
      const next = Number((await this.get(key)) ?? 0) + 1
      map.delete(key)
      map.set(key, { value: String(next), until: Number.MAX_SAFE_INTEGER }) // a counter does not expire
      return next
    },
  }
}

/** The part of an ioredis client this file uses. */
export type RedisLike = {
  get(key: string): Promise<string | null>
  set(key: string, value: string, mode: "EX", seconds: number): Promise<unknown>
  incr(key: string): Promise<number>
}

export function redisStore(client: RedisLike): CacheStore {
  return {
    get: (key) => client.get(key),
    set: async (key, value, ttlSec) => {
      await client.set(key, value, "EX", ttlSec)
    },
    incr: (key) => client.incr(key),
  }
}

let current: CacheStore | null | undefined // undefined = not decided yet

/** The store this process uses: the cache Redis when `CACHE_REDIS_URL` is set, else memory. Decided once. */
export function catalogStore(): CacheStore | null {
  if (current !== undefined) return current
  const url = process.env.CACHE_REDIS_URL
  if (!url) {
    current = memoryStore()
    return current
  }
  try {
    // ioredis comes with Medusa's Redis modules (see jobs/redis-memory.ts for why it is loaded like this)
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod: any = require("ioredis")
    const IORedis: any = typeof mod === "function" ? mod : typeof mod.default === "function" ? mod.default : mod.default?.default
    const client = new IORedis(url, {
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false, // no queue of commands behind a Redis that is down: they fail at once and the caller builds the answer
      connectTimeout: 1500,
      commandTimeout: 500,
      retryStrategy: (n: number) => Math.min(n * 500, 5000),
    })
    let told = false
    client.on("error", (e: Error) => {
      if (!told) console.log(`[catalog-cache] cache Redis: ${e.message} (answers are built without the cache until it is back)`)
      told = true
    })
    client.on("ready", () => {
      told = false
    })
    current = redisStore(client)
  } catch (e) {
    console.log(`[catalog-cache] cache Redis could not be set up: ${(e as Error).message}`)
    current = null
  }
  return current
}

/** For tests: use this store (or none) from now on. */
export function setCatalogStore(store: CacheStore | null | undefined) {
  current = store
}

/** The version, or null when it cannot be read (then nothing may be cached). */
export async function catalogVersion(store: CacheStore | null = catalogStore()): Promise<string | null> {
  if (!store) return null
  try {
    return (await store.get(VERSION_KEY)) ?? "0"
  } catch {
    return null
  }
}

/** Something a shopper can see has changed: every cached catalogue answer is now old. Never throws. */
export async function bumpCatalogVersion(why = "change", store: CacheStore | null = catalogStore()): Promise<void> {
  if (!store) return
  try {
    await store.incr(VERSION_KEY)
  } catch (e) {
    console.log(`[catalog-cache] could not raise the version (${why}): ${(e as Error).message}`)
  }
}

/** The same request always gives the same key: parameters are sorted and empty ones dropped. */
export function cacheKey(endpoint: string, params: Record<string, unknown>, version: string): string {
  const clean = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== "")
    .sort()
    .map((k) => [k, Array.isArray(params[k]) ? [...(params[k] as unknown[])].sort() : params[k]])
  const hash = createHash("sha1").update(JSON.stringify(clean)).digest("hex").slice(0, 20)
  return `kc:fast:v${version}:${endpoint}:${hash}`
}

export type Cached<T> = { value: T; source: "cache" | "built" | "uncached" }

const inflight = new Map<string, Promise<unknown>>()

/**
 * The cached answer for this request, or `build()`'s and then cached. When the store or the version is unavailable the answer is built and not
 * cached. Requests for the same key at the same moment share one `build()` (no stampede on a cold key). `build()` errors are the caller's.
 */
export async function cachedJson<T>(
  endpoint: string,
  params: Record<string, unknown>,
  build: () => Promise<T>,
  opts: { store?: CacheStore | null; ttlSec?: number } = {}
): Promise<Cached<T>> {
  const store = opts.store === undefined ? catalogStore() : opts.store
  const version = await catalogVersion(store)
  if (!store || version === null) return { value: await build(), source: "uncached" }
  const key = cacheKey(endpoint, params, version)
  try {
    const raw = await store.get(key)
    if (raw) return { value: JSON.parse(raw) as T, source: "cache" }
  } catch {
    // a bad value or a store that just failed: build it
  }
  let pending = inflight.get(key) as Promise<T> | undefined
  if (!pending) {
    pending = build().finally(() => inflight.delete(key))
    inflight.set(key, pending)
  }
  const value = await pending
  try {
    await store.set(key, JSON.stringify(value), opts.ttlSec ?? FAST_TTL_SEC)
  } catch {
    // not cached this time
  }
  return { value, source: "built" }
}

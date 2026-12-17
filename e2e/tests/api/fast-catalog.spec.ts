import { APIRequestContext, expect } from "@playwright/test"
import { test } from "../../fixtures"
import { ENV } from "../../config/env"

/**
 * The fast catalogue route (GET /store/fast-products) is a hand-written copy of what Medusa computes for prices and stock. This is the proof that
 * it still is one: every product of the shop, asked both ways, must agree on each variant's price, "was" price and in-stock flag, and on what the
 * storefront would show. If this fails the route is not to be trusted and the storefront must not use it.
 */
const headers = { "x-publishable-api-key": ENV.publishableKey }
const FIELDS = "id,handle,title,thumbnail,+metadata,*collection,*categories,*variants.calculated_price,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder"

async function region(request: APIRequestContext): Promise<string> {
  const res = await request.get(`${ENV.backend}/store/regions`, { headers })
  expect(res.ok(), await res.text()).toBeTruthy()
  return (await res.json()).regions[0].id
}

const inStock = (v: any) => !v.manage_inventory || !!v.allow_backorder || (v.inventory_quantity ?? 0) > 0

test.describe("API: the fast catalogue agrees with Medusa", () => {
  test("every product: price, was-price, stock and what the storefront would show", async ({ request }) => {
    const region_id = await region(request)
    const all: any[] = []
    for (let offset = 0; ; offset += 100) {
      const res = await request.get(`${ENV.backend}/store/products`, { headers, params: { region_id, limit: 100, offset, fields: FIELDS, order: "-created_at" } })
      expect(res.ok(), await res.text()).toBeTruthy()
      const body = await res.json()
      all.push(...body.products)
      if (offset + 100 >= body.count) break
    }
    expect(all.length).toBeGreaterThan(0)

    const fast = new Map<string, any>()
    let total = 0
    for (let offset = 0; ; offset += 100) {
      const res = await request.get(`${ENV.backend}/store/fast-products`, { headers, params: { region_id, limit: 100, offset } })
      expect(res.status(), await res.text()).toBe(200)
      const body = await res.json()
      total = body.count
      for (const p of body.products) fast.set(p.id, p)
      if (offset + 100 >= body.count) break
    }
    expect(total).toBe(all.length)

    const wrong: string[] = []
    for (const p of all) {
      const f = fast.get(p.id)
      if (!f) { wrong.push(`${p.handle}: missing from the fast route`); continue }
      if (f.handle !== p.handle || f.title !== p.title || (f.thumbnail ?? null) !== (p.thumbnail ?? null)) wrong.push(`${p.handle}: name, handle or photo differ`)
      for (const v of p.variants || []) {
        const fv = f.variants.find((x: any) => x.id === v.id)
        const cp = v.calculated_price
        if (!fv) { wrong.push(`${p.handle}: variant ${v.id} missing`); continue }
        if (fv.price !== (cp?.calculated_amount ?? null)) wrong.push(`${p.handle}: price ${fv.price} vs Medusa ${cp?.calculated_amount}`)
        if (fv.original_price !== (cp?.original_amount ?? null)) wrong.push(`${p.handle}: was-price ${fv.original_price} vs Medusa ${cp?.original_amount}`)
        if (fv.in_stock !== inStock(v)) wrong.push(`${p.handle}: in_stock ${fv.in_stock} vs Medusa ${inStock(v)} (quantity ${v.inventory_quantity})`)
      }
      // the storefront's isShowable(p) and isShowable(p, true)
      const restricted = p.metadata?.kc_restricted === true || p.metadata?.kc_restricted === "true"
      const intimate = !!p.categories?.some((c: any) => c.handle === "sexual-wellness")
      const stocked = !!p.variants?.some(inStock)
      const showable = !!p.thumbnail && !restricted && !intimate && stocked
      const showableIntimate = !!p.thumbnail && !restricted && stocked
      if (f.showable !== showable) wrong.push(`${p.handle}: showable ${f.showable} vs ${showable}`)
      if (f.showable_intimate !== showableIntimate) wrong.push(`${p.handle}: showable_intimate ${f.showable_intimate} vs ${showableIntimate}`)
      if ((f.collection?.handle ?? null) !== (p.collection?.handle ?? null)) wrong.push(`${p.handle}: collection differs`)
    }
    expect(wrong, wrong.slice(0, 20).join("\n")).toEqual([])
  })

  test("a search (q) finds exactly the products Medusa's own search finds", async ({ request }) => {
    const region_id = await region(request)
    const names = await (await request.get(`${ENV.backend}/store/products`, { headers, params: { limit: 100, fields: "title,variants.sku" } })).json()
    const first = names.products.slice(0, 6).map((p: any) => String(p.title).split(/\s+/)[0])
    const skus = names.products.flatMap((p: any) => (p.variants || []).map((v: any) => v.sku)).filter(Boolean).slice(0, 3)
    // one word, several words in any order, capitals, Bangla, a part of a SKU, the wildcards a shopper may type, and nothing at all
    const terms = ["vitamin", "VITAMIN", "omega 3", "d3 vitamin", "ভিটামিন", "baby", "a", "%", "_", "zzqq", ...first, ...skus, ...skus.map((s: string) => s.slice(2, 6))]
    const wrong: string[] = []
    for (const q of terms) {
      const ids = async (path: string, params: Record<string, any>) => {
        const res = await request.get(`${ENV.backend}${path}`, { headers, params: { region_id, q, limit: 100, ...params } })
        expect(res.status(), await res.text()).toBe(200)
        const body = await res.json()
        return { count: body.count as number, ids: (body.products as any[]).map((p) => p.id).sort().join(",") }
      }
      const m = await ids("/store/products", { fields: "id", order: "-created_at" })
      const f = await ids("/store/fast-products", {})
      if (m.count !== f.count || m.ids !== f.ids) wrong.push(`"${q}": Medusa ${m.count}, fast ${f.count}`)
    }
    expect(wrong, wrong.join("\n")).toEqual([])
  })

  test("the same request twice: the second comes from the cache and is the same answer", async ({ request }) => {
    const region_id = await region(request)
    const params = { region_id, limit: 7, offset: 1 }
    const a = await request.get(`${ENV.backend}/store/fast-products`, { headers, params })
    const b = await request.get(`${ENV.backend}/store/fast-products`, { headers, params })
    expect(a.status()).toBe(200)
    expect(["built", "uncached", "cache"]).toContain(a.headers()["x-kc-fast"])
    expect(b.headers()["x-kc-fast"]).not.toBe("fallback")
    expect(await b.json()).toEqual(await a.json())
  })

  test("one product by handle, and a handle nobody has", async ({ request }) => {
    const region_id = await region(request)
    const list = await (await request.get(`${ENV.backend}/store/fast-products`, { headers, params: { region_id, limit: 1 } })).json()
    const first = list.products[0]
    const one = await request.get(`${ENV.backend}/store/fast-products/${encodeURIComponent(first.handle)}`, { headers, params: { region_id } })
    expect(one.status(), await one.text()).toBe(200)
    expect((await one.json()).product).toEqual(first)
    const none = await request.get(`${ENV.backend}/store/fast-products/no-such-product-here`, { headers, params: { region_id } })
    expect(none.status()).toBe(404)
  })

  test("asks for what it needs, and answers a plain 400 / 404 otherwise", async ({ request }) => {
    const region_id = await region(request)
    const get = (params: Record<string, string>, h: Record<string, string> = headers) => request.get(`${ENV.backend}/store/fast-products`, { headers: h, params })
    expect((await get({})).status()).toBe(400) // no region
    expect((await get({ region_id, limit: "0" })).status()).toBe(400)
    expect((await get({ region_id, limit: "101" })).status()).toBe(400)
    expect((await get({ region_id, offset: "-1" })).status()).toBe(400)
    expect((await get({ region_id, order: "price" })).status()).toBe(400)
    expect((await get({ region_id, collection: "No Such; DROP TABLE" })).status()).toBe(400)
    expect((await get({ region_id, ids: "not-an-id" })).status()).toBe(400)
    expect((await get({ region_id, surprise: "1" })).status()).toBe(400)
    expect((await get({ region_id, q: "x".repeat(201) })).status()).toBe(400)
    expect((await get({ region_id: "reg_doesnotexist0000" })).status()).toBe(404)
    expect((await get({ region_id }, {})).status()).toBe(400) // the publishable key is still required, like every /store route
  })

  test("the product count and the pages add up", async ({ request }) => {
    const region_id = await region(request)
    const first = await (await request.get(`${ENV.backend}/store/fast-products`, { headers, params: { region_id, limit: 5, offset: 0 } })).json()
    const second = await (await request.get(`${ENV.backend}/store/fast-products`, { headers, params: { region_id, limit: 5, offset: 5 } })).json()
    const beyond = await (await request.get(`${ENV.backend}/store/fast-products`, { headers, params: { region_id, limit: 5, offset: 99999 } })).json()
    expect(first.products.length).toBeLessThanOrEqual(5)
    expect(second.count).toBe(first.count)
    expect(beyond.products).toEqual([])
    expect(beyond.count).toBe(first.count)
    const ids = new Set([...first.products, ...second.products].map((p: any) => p.id))
    expect(ids.size).toBe(first.products.length + second.products.length) // no product on two pages
  })
})

import { sameClosingAgain } from "../cashup"
import { saleByKey } from "../counter-sale"
import { overDiscountCap } from "../offline"
import { CASHIER_HIDDEN_STORE_KEYS, scrubStoreForCashier } from "../roles"

describe("sameClosingAgain: a closing pressed twice is one closing", () => {
  const now = Date.parse("2026-11-27T12:00:00Z")
  const last = { created_at: new Date(now - 20_000).toISOString(), counted: 5400, carried: 1000, closed_by: "user_1" }
  it("is the same within a minute, with the same count, carry and login", () => {
    expect(sameClosingAgain(last, { counted: 5400, carried: 1000 }, "user_1", now)).toBe(true)
  })
  it("is not when the count, the carry or the login differs, or a minute has passed", () => {
    expect(sameClosingAgain(last, { counted: 5401, carried: 1000 }, "user_1", now)).toBe(false)
    expect(sameClosingAgain(last, { counted: 5400, carried: 900 }, "user_1", now)).toBe(false)
    expect(sameClosingAgain(last, { counted: 5400, carried: 1000 }, "user_2", now)).toBe(false)
    expect(sameClosingAgain(last, { counted: 5400, carried: 1000 }, "user_1", now + 60_000)).toBe(false)
  })
  it("the carry is capped at the count, as it is when saved", () => {
    expect(sameClosingAgain({ ...last, counted: 500, carried: 500 }, { counted: 500, carried: 9999 }, "user_1", now)).toBe(true)
  })
})

describe("overDiscountCap: an offline discount above a cashier's limit is reported, never refused", () => {
  it("no cap, no discount or nothing sold is never over", () => {
    expect(overDiscountCap(100, 200, null)).toBe(false)
    expect(overDiscountCap(100, 200, undefined)).toBe(false)
    expect(overDiscountCap(0, 200, 5)).toBe(false)
    expect(overDiscountCap(10, 0, 5)).toBe(false)
  })
  it("is over only above the percent (exactly the cap is allowed)", () => {
    expect(overDiscountCap(10, 200, 5)).toBe(false) // exactly 5%
    expect(overDiscountCap(11, 200, 5)).toBe(true)
    expect(overDiscountCap(200, 200, 5)).toBe(true) // a 100% discount
  })
})

describe("saleByKey: the sale a till already made", () => {
  const container = (orders: any[]) => ({ resolve: () => ({ graph: async () => ({ data: orders }) }) }) as any
  it("returns the order carrying the key, flagged already, shaped like a fresh sale", async () => {
    const r = await saleByKey(container([{ id: "o1", display_id: 7, total: 300, metadata: { kc_sale_key: "abc12345", kc_counter_parts: { cash: 300 } } }, { id: "o2", display_id: 8, total: 5, metadata: {} }]), "abc12345")
    expect(r).toEqual({ order_id: "o1", display_id: 7, total: 300, parts: { cash: 300 }, warning: undefined, already: true })
  })
  it("is null when no recent order carries it", async () => {
    expect(await saleByKey(container([{ id: "o2", display_id: 8, total: 5, metadata: {} }]), "abc12345")).toBeNull()
    expect(await saleByKey(container([]), "abc12345")).toBeNull()
  })
})

describe("scrubStoreForCashier: the store record without the shop's secrets", () => {
  const meta = { kc_couriers: { steadfast: "cipher" }, kc_meta: { token: "cipher" }, kc_rules: { owner_phone: "01711111111" }, kc_lang: "bn", kc_display: { discount_pill: true } }
  it("removes the courier, Meta and rules keys and keeps the rest", () => {
    const out: any = scrubStoreForCashier({ store: { id: "s1", name: "Shop", metadata: meta } })
    for (const k of CASHIER_HIDDEN_STORE_KEYS) expect(out.store.metadata[k]).toBeUndefined()
    expect(out.store.metadata.kc_lang).toBe("bn")
    expect(out.store.metadata.kc_display).toEqual({ discount_pill: true })
    expect(out.store.name).toBe("Shop")
  })
  it("handles a list of stores and bodies with no metadata, and does not change the input", () => {
    const input = { stores: [{ id: "s1", metadata: { ...meta } }, { id: "s2" }] }
    const out: any = scrubStoreForCashier(input)
    expect(out.stores[0].metadata.kc_couriers).toBeUndefined()
    expect(out.stores[1]).toEqual({ id: "s2" })
    expect((input.stores[0] as any).metadata.kc_couriers).toBeDefined()
    expect(scrubStoreForCashier(null)).toBeNull()
    expect(scrubStoreForCashier({ x: 1 })).toEqual({ x: 1 })
  })
})

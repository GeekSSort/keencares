import { codAmount, COD_PROVIDER, customerName, fullAddress, isCod, orderPhone, payments, setOrderMeta } from "../orders"

describe("reading an order", () => {
  it("orderPhone normalises however the number was typed", () => {
    expect(orderPhone({ shipping_address: { phone: "+88 01711-111111" } })).toBe("01711111111")
    expect(orderPhone({})).toBeFalsy()
  })
  it("isCod: no payment yet, or a cash-on-delivery payment, means the courier collects", () => {
    expect(isCod({})).toBe(true)
    expect(isCod({ payment_collections: [{ payments: [{ provider_id: COD_PROVIDER }] }] })).toBe(true)
    expect(isCod({ payment_collections: [{ payments: [{ provider_id: "pp_bkash_bkash" }] }] })).toBe(false)
    expect(payments({ payment_collections: [{ payments: [{ id: 1 }] }, { payments: [{ id: 2 }, { id: 3 }] }] })).toHaveLength(3)
  })
  it("codAmount is the whole total for COD and zero for an order already paid online", () => {
    expect(codAmount({ total: 1250 })).toBe(1250)
    expect(codAmount({ total: "980" })).toBe(980)
    expect(codAmount({ total: 1250, payment_collections: [{ payments: [{ provider_id: "pp_sslcommerz_sslcommerz" }] }] })).toBe(0)
    expect(codAmount({})).toBe(0)
  })
  it("customerName and fullAddress skip what is empty", () => {
    expect(customerName({ shipping_address: { first_name: "Nusrat", last_name: "Jahan" } })).toBe("Nusrat Jahan")
    expect(customerName({ shipping_address: { first_name: "Nusrat", last_name: "" } })).toBe("Nusrat")
    expect(customerName({})).toBe("Customer")
    expect(fullAddress({ shipping_address: { address_1: "House 4", address_2: "", city: "Dhaka City", province: "Dhaka", postal_code: "" } })).toBe("House 4, Dhaka City, Dhaka")
    expect(fullAddress({})).toBe("")
  })
})

describe("setOrderMeta", () => {
  const container = (fresh: any, calls: any[]) => ({ resolve: () => ({ retrieveOrder: async () => fresh(), updateOrders: async (id: string, data: any) => { calls.push([id, data]) } }) }) as any

  it("merges into what is stored now, so a key a webhook just wrote is not lost", async () => {
    const calls: any[] = []
    const o: any = { id: "o1", metadata: { kc_note: "stale copy" } }
    const merged = await setOrderMeta(container(() => ({ metadata: { kc_note: "n", kc_courier: { name: "pathao" } } }), calls), o, { kc_confirmation: "confirmed" })
    expect(merged).toEqual({ kc_note: "n", kc_courier: { name: "pathao" }, kc_confirmation: "confirmed" })
    expect(calls).toEqual([["o1", { metadata: merged }]])
    expect(o.metadata).toEqual(merged) // the caller's copy follows
  })
  it("a patch wins over the stored value for the same key", async () => {
    const calls: any[] = []
    const merged = await setOrderMeta(container(() => ({ metadata: { kc_confirmation: "pending" } }), calls), { id: "o1" }, { kc_confirmation: "cancelled" })
    expect(merged.kc_confirmation).toBe("cancelled")
  })
  it("falls back to the order it was given when the re-read fails", async () => {
    const calls: any[] = []
    const failing = { resolve: () => ({ retrieveOrder: async () => { throw new Error("gone") }, updateOrders: async (id: string, d: any) => { calls.push([id, d]) } }) } as any
    const merged = await setOrderMeta(failing, { id: "o1", metadata: { kc_note: "kept" } }, { kc_phone: "01711111111" })
    expect(merged).toEqual({ kc_note: "kept", kc_phone: "01711111111" })
  })
})

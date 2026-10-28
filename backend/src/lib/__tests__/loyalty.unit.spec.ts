import { awardForOrder, balanceOf, byPhone, newVoucherCode, pointsFor, spendBase, voucherTaka } from "../loyalty"

const S = { earn_per_taka: 100, point_taka: 1, min_redeem: 500 }

const order = (extra: any = {}) => ({
  id: "order_1",
  created_at: "2026-10-07T06:00:00Z",
  status: "completed",
  customer_id: "cus_1",
  item_total: 1000,
  metadata: {},
  shipping_address: { first_name: "Nusrat", last_name: "", phone: "01700000111" },
  ...extra,
})

describe("spendBase", () => {
  it("is what the products sold for (item_total: discounts off, VAT in, delivery out)", () => {
    expect(spendBase({ item_total: 1380 })).toBe(1380)
  })
  it("ignores subtotal, which in Medusa 2 adds delivery and takes tax-inclusive VAT out", () => {
    // order KC-709: 2 pieces for ৳5,100, delivery ৳70, 15% VAT inside the prices -> 51 points, not 44
    const o = { item_total: 5100, subtotal: 4495.65, shipping_total: 70 }
    expect(spendBase(o)).toBe(5100)
    expect(pointsFor(spendBase(o), S)).toBe(51)
  })
  it("never goes below zero", () => {
    expect(spendBase({ item_total: -5 })).toBe(0)
    expect(spendBase({})).toBe(0)
  })
})

describe("pointsFor", () => {
  it("one point per 100 taka, rounded down", () => {
    expect(pointsFor(1000, S)).toBe(10)
    expect(pointsFor(1099, S)).toBe(10)
    expect(pointsFor(99, S)).toBe(0)
    expect(pointsFor(0, S)).toBe(0)
  })
})

describe("balanceOf", () => {
  it("adds earns, redeems and adjustments together", () => {
    expect(balanceOf([{ phone: "01700000111", kind: "earn", points: 40 }, { phone: "01700000111", kind: "earn", points: 20 }, { phone: "01700000111", kind: "redeem", points: -50 }, { phone: "01700000111", kind: "adjust", points: 5 }])).toBe(15)
  })
})

describe("voucherTaka", () => {
  it("is null under the milestone, taka at and above it", () => {
    expect(voucherTaka(499, S)).toBeNull()
    expect(voucherTaka(500, S)).toBe(500)
    expect(voucherTaka(1234, S)).toBe(1234)
  })
  it("scales with the point's worth", () => {
    expect(voucherTaka(500, { point_taka: 2, min_redeem: 500 })).toBe(1000)
  })
})

describe("newVoucherCode", () => {
  it("is KCL- plus six unambiguous characters", () => {
    for (let i = 0; i < 50; i++) {
      expect(newVoucherCode()).toMatch(/^KCL-[A-HJ-NP-Z2-9]{6}$/)
    }
  })
})

describe("byPhone", () => {
  it("adds every channel up under one number and keeps the newest name", () => {
    const rows = byPhone([
      { phone: "01700000111", kind: "earn", points: 30, name: "Nusrat", created_at: "2026-10-01T06:00:00Z" },
      { phone: "01700000111", kind: "redeem", points: -50, name: null, created_at: "2026-10-03T06:00:00Z" },
      { phone: "01700000111", kind: "adjust", points: 40, name: "Nusrat Jahan", created_at: "2026-10-05T06:00:00Z" },
      { phone: "01700000222", kind: "earn", points: 10, name: "Rahim", created_at: "2026-10-02T06:00:00Z" },
    ])
    expect(rows).toHaveLength(2)
    expect(rows[0]).toMatchObject({ phone: "01700000111", points: 20, name: "Nusrat Jahan", last_at: "2026-10-05T06:00:00.000Z" })
    expect(rows[1]).toMatchObject({ phone: "01700000222", points: 10 })
  })
})

describe("awardForOrder", () => {
  const container = (entries: any[] = [], created: any[] = []): any => {
    const kc = {
      listLoyaltyEntries: jest.fn().mockResolvedValue(entries),
      createLoyaltyEntries: jest.fn().mockResolvedValue(created),
    }
    const stores = { listStores: jest.fn().mockResolvedValue([{ id: "store_1", metadata: {} }]) }
    return {
      resolve: (k: string) => (k === "kc" ? kc : k === "store" ? stores : {}),
      _kc: kc,
    }
  }

  it("awards one point per 100 taka of spend, named after the customer", async () => {
    const c = container()
    await awardForOrder(c, order())
    expect(c._kc.createLoyaltyEntries).toHaveBeenCalledWith(expect.objectContaining({ phone: "01700000111", kind: "earn", points: 10, taka: 1000, name: "Nusrat" }))
  })

  it("never awards the same order twice for one phone", async () => {
    const c = container([{ phone: "01700000111", kind: "earn", points: 10 }])
    expect(await awardForOrder(c, order())).toBeNull()
    expect(c._kc.createLoyaltyEntries).not.toHaveBeenCalled()
  })

  it("skips cancelled orders, orders without a number and orders before the starting day", async () => {
    const c = container()
    await awardForOrder(c, order({ status: "canceled" }))
    await awardForOrder(c, order({ shipping_address: { phone: "" } }))
    await awardForOrder(c, order({ created_at: "2026-10-01T06:00:00Z" }))
    expect(c._kc.createLoyaltyEntries).not.toHaveBeenCalled()
  })
})

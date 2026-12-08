import { orderMapReport, type MapOrder } from "../order-map"

const order = (o: Partial<MapOrder>): MapOrder => ({ district: "Dhaka", thana: null, inside_dhaka: false, stage: "delivered", total: 1000, sale: true, prepaid: false, lines: [], ...o })

describe("orderMapReport", () => {
  const r = orderMapReport([
    order({ district: "Sylhet", total: 500 }),
    order({ district: "Sylhet", stage: "cancelled", sale: false }),
    order({ district: "Sylhet", stage: "returned", sale: false }),
    order({ district: "Sylhet", stage: "pending", prepaid: true, lines: [{ title: "Vitamin C", category: "Supplements", quantity: 2 }, { title: "Zinc", category: "Supplements", quantity: 1 }] }),
    order({ inside_dhaka: true, thana: "Mirpur", lines: [{ title: "Vitamin C", category: "Supplements", quantity: 1 }] }),
    order({ inside_dhaka: true, thana: null }),
    order({ district: null }),
  ])
  const sylhet = r.districts.find((d) => d.name === "Sylhet")!

  it("counts each stage once, and sales only for orders that stayed", () => {
    expect(sylhet).toMatchObject({ orders: 4, cancelled: 1, returned: 1, delivered: 1, open: 1, kept: 2, sales: 1500, cod: 3, prepaid: 1 })
  })
  it("rates: cancelled of all orders, returned of the parcels that ended, delivered of all orders, average of what stayed", () => {
    expect(sylhet).toMatchObject({ cancel_rate: 25, return_rate: 50, delivered_rate: 25, average: 750 })
  })
  it("a category counts once per order; a product counts its pieces", () => {
    expect(sylhet.top_categories).toEqual([{ name: "Supplements", count: 1 }])
    expect(sylhet.top_products).toEqual([{ title: "Vitamin C", quantity: 2 }, { title: "Zinc", quantity: 1 }])
  })
  it("Dhaka city orders are split by thana; an unmatched area is 'other'; no district is 'unknown'", () => {
    expect(r.districts.find((d) => d.name === "Dhaka")!.orders).toBe(2)
    expect(r.dhaka.inside.orders).toBe(2)
    expect(r.dhaka.thanas).toHaveLength(1)
    expect(r.dhaka.thanas[0]).toMatchObject({ name: "Mirpur", orders: 1 })
    expect(r.dhaka.other.orders).toBe(1)
    expect(r.unknown.orders).toBe(1)
    expect(r.total.orders).toBe(7)
  })
  it("places are listed most orders first", () => {
    expect(r.districts.map((d) => d.name)).toEqual(["Sylhet", "Dhaka"])
  })
  it("nothing to count gives zeros, not NaN", () => {
    expect(orderMapReport([]).total).toMatchObject({ orders: 0, cancel_rate: 0, return_rate: 0, average: 0 })
  })
})

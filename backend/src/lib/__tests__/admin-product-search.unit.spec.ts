import { planProductSearch, rankedBody } from "../admin-product-search"

const hits = ["p_omega", "p_fish", "p_cod"]
const plain = ["p_fish", "p_draft"]

describe("the admin's product search with the search engine", () => {
  it("shows the engine's best first, then what Medusa's own search found, a page at a time", () => {
    const plan = planProductSearch({ q: "omga fsh", limit: "2", offset: "0", fields: "id,title" }, hits, plain)
    expect(plan.ids).toEqual(["p_omega", "p_fish"])
    expect(plan.ranked?.count).toBe(4)
    const next = planProductSearch({ q: "omga fsh", limit: "2", offset: "2" }, hits, plain)
    expect(next.ids).toEqual(["p_cod", "p_draft"])
    expect(next.ranked?.offset).toBe(2)
  })

  it("leaves the order and the pages to Medusa when another filter or a sort is used", () => {
    expect(planProductSearch({ q: "omga", status: ["draft"], limit: "20" }, hits, plain)).toEqual({ ids: ["p_omega", "p_fish", "p_cod", "p_draft"], ranked: null })
    expect(planProductSearch({ q: "omga", order: "title" }, hits, plain).ranked).toBeNull()
  })

  it("puts Medusa's answer in the engine's order, with the count of the whole search", () => {
    const plan = planProductSearch({ q: "x", limit: "3" }, hits, plain)
    const body = rankedBody({ products: [{ id: "p_cod" }, { id: "p_omega" }, { id: "p_fish" }], count: 3, offset: 0, limit: 3 }, plan.ranked!)
    expect(body.products.map((p: any) => p.id)).toEqual(["p_omega", "p_fish", "p_cod"])
    expect(body.count).toBe(4)
    expect(rankedBody({ message: "no" }, plan.ranked!)).toEqual({ message: "no" })
  })
})

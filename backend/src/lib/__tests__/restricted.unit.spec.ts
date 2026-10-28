import { variantIdsIn } from "../restricted"

describe("variantIdsIn", () => {
  it("reads a single added line", () => {
    expect(variantIdsIn({ variant_id: "variant_1", quantity: 1 })).toEqual(["variant_1"])
  })
  it("reads every item of a cart created with items (the way that skipped the check)", () => {
    expect(variantIdsIn({ region_id: "reg_1", items: [{ variant_id: "variant_1" }, { variant_id: "variant_2" }] })).toEqual(["variant_1", "variant_2"])
  })
  it("ignores bodies with no items, junk entries and repeats", () => {
    expect(variantIdsIn({ region_id: "reg_1" })).toEqual([])
    expect(variantIdsIn(undefined)).toEqual([])
    expect(variantIdsIn({ items: [null, {}, { variant_id: 5 }, { variant_id: "variant_1" }, { variant_id: "variant_1" }] })).toEqual(["variant_1"])
  })
})

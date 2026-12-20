import { splitQty } from "../till-qty"

describe("splitQty (a quantity typed in the till's scan box)", () => {
  it("takes a quantity before a barcode or a name", () => {
    expect(splitQty("3*8901234567890")).toEqual({ qty: 3, rest: "8901234567890" })
    expect(splitQty("2 * napa")).toEqual({ qty: 2, rest: "napa" })
    expect(splitQty("12×vitamin c")).toEqual({ qty: 12, rest: "vitamin c" })
  })
  it("takes a quantity after a barcode or a name", () => {
    expect(splitQty("8901234567890*3")).toEqual({ qty: 3, rest: "8901234567890" })
    expect(splitQty("napa extra *2")).toEqual({ qty: 2, rest: "napa extra" })
  })
  it("reads Bangla digits", () => {
    expect(splitQty("৩*napa")).toEqual({ qty: 3, rest: "napa" })
  })
  it("a quantity alone is for the next product", () => {
    expect(splitQty("4*")).toEqual({ qty: 4, rest: "" })
    expect(splitQty(" 4 × ")).toEqual({ qty: 4, rest: "" })
  })
  it("leaves plain scans, names and nonsense alone", () => {
    expect(splitQty("8901234567890")).toEqual({ qty: null, rest: "8901234567890" })
    expect(splitQty("napa")).toEqual({ qty: null, rest: "napa" })
    expect(splitQty("0*napa")).toEqual({ qty: null, rest: "0*napa" })
    expect(splitQty("1000*napa")).toEqual({ qty: null, rest: "1000*napa" })
    expect(splitQty("*")).toEqual({ qty: null, rest: "*" })
  })
})

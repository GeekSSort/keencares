import { soundKey, soundsLike } from "../sound-alike"

const shop = ["Napa Extra 500mg", "Dettol Antiseptic Liquid", "Lux Soap", "Senora Sanitary Pads", "Pampers Baby Dry", "Vitamin C 1000", "Nivea Cream", "Sunsilk Shampoo", "Vaseline Lotion"].map((title) => ({ title }))
const found = (q: string) => soundsLike(q, shop).map((r) => r.title)

describe("finding a product by how its name sounds", () => {
  it("finds brand names typed in Bangla", () => {
    expect(found("নাপা")[0]).toBe("Napa Extra 500mg")
    expect(found("ডেটল")).toContain("Dettol Antiseptic Liquid")
    expect(found("লাক্স")).toContain("Lux Soap")
    expect(found("সেনোরা")).toContain("Senora Sanitary Pads")
    expect(found("প্যাম্পার্স")).toContain("Pampers Baby Dry")
    expect(found("ভিটামিন")).toContain("Vitamin C 1000")
    expect(found("ক্রিম")).toContain("Nivea Cream")
    expect(found("শ্যাম্পু")).toContain("Sunsilk Shampoo")
    expect(found("লোশন")).toContain("Vaseline Lotion")
  })
  it("finds a name spelt by ear, and keeps numbers exact", () => {
    expect(found("detol")).toContain("Dettol Antiseptic Liquid")
    expect(found("napa 500")).toEqual(["Napa Extra 500mg"])
    expect(found("napa ৫০০")).toEqual(["Napa Extra 500mg"])
    expect(found("napa 250")).toEqual([])
  })
  it("does not take a unit of measure for a name", () => {
    expect(soundsLike("ওমেগা", [{ title: "DHEA 25 mg 90 Tablets" }, { title: "Boots Omega 3 Fish Oil 1000mg" }]).map((r) => r.title)).toEqual(["Boots Omega 3 Fish Oil 1000mg"])
  })
  it("says nothing rather than guessing from almost nothing", () => {
    expect(found("o")).toEqual([])
    expect(found("zzzz")).toEqual([])
    expect(soundKey("ও")).toBe("")
  })
})

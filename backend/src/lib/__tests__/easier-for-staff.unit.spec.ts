import { cleanNumber, digitsOnly } from "../../admin/lib/digits"
import { oldPriceAfter } from "../counter-stock"
import { drawer } from "../finance"
import { onceByKey } from "../once"

describe("number boxes take Bangla digits", () => {
  it("writes ০-৯ as 0-9 and drops what is not a number", () => {
    expect(cleanNumber("১২৫০০")).toBe("12500")
    expect(cleanNumber("১,২৫০ টাকা")).toBe("1250")
    expect(cleanNumber("১২.৫০", { decimal: true })).toBe("12.50")
    expect(cleanNumber("1.2.3", { decimal: true })).toBe("1.23")
    expect(cleanNumber("১২.৫")).toBe("125")
    expect(cleanNumber("-৫০", { signed: true })).toBe("-50")
    expect(cleanNumber("-৫০")).toBe("50")
    expect(digitsOnly("০১৭১২-৩৪৫")).toBe("01712345")
  })
})

describe("a price typed wrong and then corrected leaves no false old price", () => {
  it("lifts the old price with a higher price and puts it back afterwards", () => {
    expect(oldPriceAfter(7900, 940, null)).toEqual({ base: 7900, keep: 940 })
    expect(oldPriceAfter(790, 7900, 940)).toEqual({ base: 940, keep: null })
  })
  it("keeps the first old price through a second slip", () => {
    expect(oldPriceAfter(79000, 7900, 940)).toEqual({ base: 79000, keep: 940 })
  })
  it("leaves the old price alone for an ordinary change", () => {
    expect(oldPriceAfter(800, 940, null)).toEqual({ base: null })
    expect(oldPriceAfter(1200, 7900, 940)).toEqual({ base: null })
  })
})

describe("cash paid out of the drawer", () => {
  it("is expected to be gone at closing", () => {
    expect(drawer(500, 3000, 100, 2400, 1000)).toEqual({ expected: 2400, difference: 0 })
  })
})

describe("one save per press", () => {
  it("gives a second press the first result, and lets a failed save be tried again", async () => {
    let runs = 0
    const work = async () => ++runs
    const [a, b] = await Promise.all([onceByKey("k1", work), onceByKey("k1", work)])
    expect([a.value, b.value, b.again, runs]).toEqual([1, 1, true, 1])
    await expect(onceByKey("k2", async () => { throw new Error("no") })).rejects.toThrow("no")
    expect((await onceByKey("k2", work)).value).toBe(2)
    expect((await onceByKey(undefined, work)).again).toBe(false)
  })
})

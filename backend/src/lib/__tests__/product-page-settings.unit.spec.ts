import { DEFAULT_PACKS, DEFAULT_PRODUCT_PAGE, normalizeProductPage } from "../product-page-settings"

describe("normalizeProductPage", () => {
  it("is all standard wording and all blocks on when nothing is stored", () => {
    for (const raw of [undefined, null, {}, "x", 42, []]) expect(normalizeProductPage(raw)).toEqual(DEFAULT_PRODUCT_PAGE)
    expect(DEFAULT_PRODUCT_PAGE.strip.lines).toHaveLength(3)
    expect(DEFAULT_PRODUCT_PAGE.packs.options).toEqual(DEFAULT_PACKS)
  })
  it("turns a block off only for an explicit false", () => {
    expect(normalizeProductPage({ strip: { on: false } }).strip.on).toBe(false)
    for (const odd of [0, "false", null, undefined, "off"]) expect(normalizeProductPage({ help: { on: odd } }).help.on).toBe(true)
  })
  it("trims and caps texts and always keeps three strip lines", () => {
    const n = normalizeProductPage({ strip: { lines: [{ en: "  Original  ", bn: "আসল" }, { en: "x".repeat(500) }, 7, { en: "4th" }] } })
    expect(n.strip.lines).toHaveLength(3)
    expect(n.strip.lines[0]).toEqual({ en: "Original", bn: "আসল" })
    expect(n.strip.lines[1].en).toHaveLength(200)
    expect(n.strip.lines[2]).toEqual({ en: "", bn: "" })
  })
  it("keeps only comparison rows whose three texts all have something, at most six", () => {
    const row = (q: string, us: string, them: string) => ({ q: { en: q }, us: { en: us }, them: { bn: them } })
    const n = normalizeProductPage({ compare: { rows: [row("Q1", "U1", "T1"), row("", "U", "T"), row("Q", "", "T"), row("Q", "U", ""), ...Array.from({ length: 9 }, (_, i) => row(`Q${i}`, "U", "T"))] } })
    expect(n.compare.rows).toHaveLength(6)
    expect(n.compare.rows[0].q).toEqual({ en: "Q1", bn: "" })
    expect(n.compare.rows[0].them).toEqual({ en: "", bn: "T1" })
  })
  it("offers sorted, unique pack counts from 1 to 10, up to five, and falls back to 1, 2, 3", () => {
    expect(normalizeProductPage({ packs: { options: [3, 1, 3, 2, "5", 0, 11, 2.5, "x"] } }).packs.options).toEqual([1, 2, 3, 5])
    expect(normalizeProductPage({ packs: { options: [10, 9, 8, 7, 6, 5, 4] } }).packs.options).toEqual([4, 5, 6, 7, 8])
    for (const odd of [[], [0], "2", null, undefined]) expect(normalizeProductPage({ packs: { options: odd } }).packs.options).toEqual(DEFAULT_PACKS)
  })
})

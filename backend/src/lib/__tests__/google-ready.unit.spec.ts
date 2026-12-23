import { googleCsv, googleGaps, listedTwice } from "../google-ready"

const text = "A gentle foot cream with shea butter that softens dry, cracked heels. Rub in at night on clean, dry feet and wear socks."
const good = { id: "a", handle: "foot-cream", title: "3W Clinic Foot Cream 100ml", description: text, brand: "3W Clinic", barcode: true }

describe("ready for Google", () => {
  it("passes a product with a brand, a short clean name and a real description", () => {
    expect(googleGaps(good, false)).toEqual([])
    expect(googleGaps({ ...good, description: `• ${text}\n\n` }, false)).toEqual([]) // a bullet or blank lines are not leftovers
  })
  it("names each gap", () => {
    expect(googleGaps({ ...good, brand: null }, false)).toEqual(["brand"])
    expect(googleGaps({ ...good, title: "A".repeat(71) }, false)).toEqual(["name_long"])
    expect(googleGaps({ ...good, title: "Gum  105 pieces" }, false)).toEqual(["name_untidy"])
    expect(googleGaps({ ...good, title: "Eye Cream | Bright Eyes" }, false)).toEqual(["name_untidy"])
    expect(googleGaps({ ...good, description: "" }, false)).toEqual(["text_short"])
    expect(googleGaps({ ...good, description: `${text} Focus Keywords: foot cream, heel` }, false)).toEqual(["text_leftovers"])
    expect(googleGaps(good, true)).toEqual(["twice"])
  })
  it("finds a product listed twice by its name or by an address with a number added (real pairs from the shop)", () => {
    const p = (id: string, handle: string, title: string) => ({ id, handle, title })
    const t = listedTwice([
      p("1", "3w-clinic-honey-eye-cream-40ml", "3W Clinic Honey Eye Cream 40ml Price in Bangladesh"),
      p("2", "3w-clinic-honey-eye-cream-40ml-1", "3W Clinic Honey Eye Cream 40ml - Bright & Youthful Eyes"),
      p("3", "tone-up-45ml", "Melasma-X Tone Up Cream 45ml"),
      p("4", "tone-up-cream", "Melasma-X  Tone Up Cream 45ml | Tone Up Cream in Bangladesh"),
      p("5", "glucolab-50", "Glucolab 50 strips"), // no "glucolab" in the shop: not a copy
      p("6", "kolajen", "কোলাজেন"),
      p("7", "kolajen-powder", "কোলাজেন পাউডার"),
    ])
    expect([...t.keys()].sort()).toEqual(["1", "2", "3", "4"])
    expect(t.get("2")).toContain("Price in Bangladesh")
  })
  it("writes a sheet with the most to fix first, safe to open in Excel", () => {
    const csv = googleCsv([good, { id: "b", handle: "x", title: "=Bad  name, long", description: "", brand: null, barcode: false }], "https://keencares.com").trim().split("\n")
    expect(csv).toHaveLength(3)
    expect(csv[1]).toMatch(/^"'=Bad name, long",No,/)
    expect(csv[2]).toContain("3W Clinic Foot Cream 100ml,Yes,,,3W Clinic,Yes,26,")
  })
})

import { feedRows, toCsv, type Extra } from "../catalog-feed"
import type { FastProduct } from "../fast-catalog"

const base: FastProduct = {
  id: "prod_1", handle: "vitamin-d3", title: "Vitamin D3, 1000 IU", thumbnail: "https://api.keencares.com/static/d3.jpg", collection: { id: "c", title: "NOW", handle: "now" },
  variants: [{ id: "variant_1", price: 900, original_price: 1000, in_stock: true }], price: 900, original_price: 1000, currency_code: "bdt",
  on_sale: true, in_stock: true, restricted: false, intimate: false, showable: true, showable_intimate: false,
}
const extra: Extra = { id: "prod_1", description: "<p>**Strong** bones</p>", categories: [{ handle: "supplements", name: "Supplements" }], collection: { title: "NOW" }, images: [{ url: "https://api.keencares.com/static/d3-2.jpg" }], variants: [{ id: "variant_1", title: "Default", ean: "4006381333931" }] }

describe("catalogue feed", () => {
  it("gives one row per variant with the ids the events use", () => {
    const [r] = feedRows([base], new Map([["prod_1", extra]]), "https://keencares.com")
    expect(r.id).toBe("variant_1")
    expect(r.item_group_id).toBe("prod_1")
    expect(r.price).toBe("1000.00 BDT")
    expect(r.sale_price).toBe("900.00 BDT")
    expect(r.description).toBe("Strong bones")
    expect(r.link).toBe("https://keencares.com/products/vitamin-d3")
    expect(r.additional_image_link).toBe("https://api.keencares.com/static/d3-2.jpg")
    expect(r.gtin).toBe("4006381333931")
    expect(r.product_type).toBe("Supplements")
  })
  it("leaves out prescription-only, intimate and sensitive products, and those without a photo", () => {
    const m = new Map([["prod_1", extra]])
    expect(feedRows([{ ...base, restricted: true }], m, "")).toHaveLength(0)
    expect(feedRows([{ ...base, intimate: true }], m, "")).toHaveLength(0)
    expect(feedRows([base], new Map([["prod_1", { ...extra, metadata: { kc_ad_sensitive: true } }]]), "")).toHaveLength(0)
    expect(feedRows([{ ...base, thumbnail: null }], new Map([["prod_1", { ...extra, images: [] }]]), "")).toHaveLength(0)
  })
  it("quotes commas and quotes in the CSV", () => {
    const csv = toCsv(feedRows([base], new Map([["prod_1", extra]]), "https://keencares.com"))
    expect(csv.split("\n")[0].startsWith("id,item_group_id,title")).toBe(true)
    expect(csv).toContain('"Vitamin D3, 1000 IU"')
  })
})

describe("catalogue feed: Merchant Center rules", () => {
  const m = (e: Extra) => new Map([["prod_1", e]])
  it("says identifier_exists no when there is no genuine barcode, and cleans the description", () => {
    const own = { ...extra, description: "Strong bones. Keywords Included: x", variants: [{ id: "variant_1", barcode: "200000000008" }] }
    const [r] = feedRows([base], m(own), "https://keencares.com")
    expect(r.gtin).toBe("")
    expect(r.identifier_exists).toBe("no")
    expect(r.description).toBe("Strong bones.")
    const [g] = feedRows([base], m(extra), "https://keencares.com")
    expect(g.identifier_exists).toBe("")
  })
})

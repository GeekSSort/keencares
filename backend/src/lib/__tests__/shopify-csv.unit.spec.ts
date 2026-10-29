import { categoryFor, duplicateTitles, fromShopify, parseCsv } from "../shopify-csv"

const HEAD = "Handle,Title,Body (HTML),Tags,Product Category,Option1 Name,Option1 Value,Variant SKU,Variant Grams,Variant Inventory Policy,Variant Price,Image Src,Image Position"

describe("reading a Shopify export", () => {
  it("reads quoted cells with commas, doubled quotes and line breaks", () => {
    const rows = parseCsv(`a,b\r\n"x, y","say ""hi""\nthere"\r\n1,2`)
    expect(rows).toEqual([{ a: "x, y", b: 'say "hi"\nthere' }, { a: "1", b: "2" }])
  })

  it("folds picture-only rows into their product and keeps the picture order", () => {
    const [item] = fromShopify(parseCsv([
      HEAD,
      "cream,Rose cream,<p>Soft</p><ul><li>Fast</li></ul>,,Health & Beauty > Personal Care > Cosmetics > Skin Care,Title,Default Title,'77,0,deny,450.00,https://cdn/x/a.jpg?v=1,1",
      "cream,,,,,,,,,,,https://cdn/x/b.jpg,2",
    ].join("\n")))
    expect(item.images).toEqual(["https://cdn/x/a.jpg", "https://cdn/x/b.jpg"])
    expect(item.thumbnail).toBe("https://cdn/x/a.jpg")
    expect(item.description).toBe("Soft\n- Fast")
    expect(item.sku).toBe("77") // Shopify's leading apostrophe is dropped
    expect(item.price).toBe(450)
    expect(item.category).toBe("Beauty")
    expect(item.option).toBeNull() // a plain product: Pack / Default
  })

  it("makes a web address Medusa accepts, which a ® breaks", () => {
    const [item] = fromShopify(parseCsv([HEAD, "actikid®-beans-91,Actikid beans,,,,Title,Default Title,,0,deny,990,,1"].join("\n")))
    expect(item.handle).toBe("actikid-beans-91")
    expect(item.notes.join()).toContain("web address changed")
  })

  it("blanks a SKU two products share, and flags a missing price, picture or category", () => {
    const items = fromShopify(parseCsv([
      HEAD,
      "a,Alpha,,,,Title,Default Title,10,0,deny,100,,1",
      "b,Beta,,,,Title,Default Title,10,0,deny,0,,1",
    ].join("\n")))
    expect(items.map((i) => i.sku)).toEqual([null, null])
    expect(items[1].notes).toEqual(expect.arrayContaining(["no price", "no picture", "no category"]))
  })

  it("keeps a real option and backorder policy", () => {
    const [item] = fromShopify(parseCsv([HEAD, "p,Plan,,,,Payment Type,PartPayment,,0,continue,500,,1"].join("\n")))
    expect(item.option).toEqual({ name: "Payment Type", value: "PartPayment" })
    expect(item.backorder).toBe(true)
  })

  it("finds the same title used twice", () => {
    const items = fromShopify(parseCsv([HEAD, "a,Foot Cream,,,,Title,Default Title,,0,deny,740,,1", "a-1,foot cream,,,,Title,Default Title,,0,deny,480,,1"].join("\n")))
    expect(duplicateTitles(items)).toEqual([{ title: "Foot Cream", products: [{ handle: "a", price: 740 }, { handle: "a-1", price: 480 }] }])
  })
})

describe("category", () => {
  it("goes by the Shopify path first, then tags, and only guesses from the title when there is none", () => {
    expect(categoryFor("Baby & Toddler > Baby Health", "", "Baby cream")).toBe("Baby & Mom Care")
    expect(categoryFor("Health & Beauty > Health Care > Condoms", "", "Pack")).toBe("Sexual Wellness")
    expect(categoryFor("Health & Beauty > Health Care > Fitness & Nutrition > Vitamins & Supplements > Zinc", "", "Zinc")).toBe("Supplements")
    expect(categoryFor("Uncategorized", "", "NIVEA Crème 150ml")).toBe("Beauty")
    expect(categoryFor("", "", "Partial Payment")).toBeNull()
  })
})

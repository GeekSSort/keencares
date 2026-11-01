import { detailsOf, editedContent, productContent } from "../product-content"

const intro = "Nature's Bounty Hair, Skin & Nails 250 Softgels is a premium beauty supplement from the USA, formulated with Biotin and Vitamins C & E."

describe("productContent", () => {
  it("is empty for a product with no text", () => {
    expect(productContent({ price: 500 })).toEqual({ description: undefined, metadata: undefined, organised: [] })
  })

  it("keeps the typed details, the expiry and an MRP above the price", () => {
    const r = productContent({ price: 500, mrp: 650, expiry: "2028-03", details: { origin: " USA ", importer: "KeenCares Ltd.", net_qty: "250 softgels", batch: "B2409" } })
    expect(r.metadata).toEqual({ kc_expiry: "2028-03", kc_mrp: 650, kc_origin: "USA", kc_importer: "KeenCares Ltd.", kc_net_qty: "250 softgels", kc_batch: "B2409" })
    expect(productContent({ price: 500, mrp: 500 }).metadata).toBeUndefined() // an old price that is not higher is no old price
    expect(productContent({ price: 500, mrp: 400 }).metadata).toBeUndefined()
  })

  it("organises a pasted description into the product's sections", () => {
    const r = productContent({
      price: 3200,
      description: `${intro}\n\nKey Benefits\n\n- Supports healthy hair\n\n- Supports strong nails\n\nHow to use\n\nTake two softgels daily with a meal.\n\nFAQ\n\nQ: Is it vegetarian?\n\nA: No, the softgel shell contains gelatin.`,
    })
    expect(r.description).toBe(intro)
    expect(r.metadata).toMatchObject({ kc_highlights: "Supports healthy hair\nSupports strong nails", kc_how_to_use: "Take two softgels daily with a meal." })
    expect((r.metadata as any).kc_faq).toEqual([{ q: "Is it vegetarian?", a: "No, the softgel shell contains gelatin." }])
    expect(r.organised).toEqual(["2 benefits", "how to use", "1 question"])
  })

  it("lets what the person typed win over what is found in the text", () => {
    const r = productContent({
      price: 100,
      description: `${intro}\n\nHow to use\n\nTake one capsule daily after a meal with a glass of water.`,
      details: { how: "As directed by your doctor." },
    })
    expect(r.metadata).toEqual({ kc_how_to_use: "As directed by your doctor." })
    expect(r.description).toContain("Take one capsule daily") // not moved, so it stays in the text
    expect(r.organised).toEqual([])
  })
})

describe("editedContent", () => {
  const existing = { kc_expiry: "2028-03", kc_refill_days: 30, kc_faq: [{ q: "Mine?", a: "Yes." }], kc_how_to_use: "Old way.", kc_origin: "USA", kc_mrp: 900 }

  it("keeps keys the form does not show, and the owner's own questions", () => {
    const r = editedContent(existing, { mrp: 900, description: intro, details: detailsOf(existing) })
    expect(r.metadata).toMatchObject({ kc_expiry: "2028-03", kc_refill_days: 30, kc_faq: [{ q: "Mine?", a: "Yes." }], kc_how_to_use: "Old way.", kc_origin: "USA", kc_mrp: 900 })
    expect(r.description).toBe(intro)
  })

  it("empties a key whose box was emptied, and the old price when it is cleared", () => {
    const r = editedContent(existing, { mrp: null, description: intro, details: { ...detailsOf(existing), how: "", origin: " " } })
    // Medusa merges metadata and deletes a key that is sent as an empty string
    expect(r.metadata).toMatchObject({ kc_how_to_use: "", kc_origin: "", kc_mrp: "", kc_expiry: "2028-03" })
  })

  it("organises a pasted description into empty sections only", () => {
    const r = editedContent(existing, { mrp: 900, description: `${intro}\n\nKey Benefits\n\n- Supports healthy hair\n\n- Supports strong nails\n\nHow to use\n\nTake two softgels daily.`, details: detailsOf(existing) })
    expect(r.metadata).toMatchObject({ kc_highlights: "Supports healthy hair\nSupports strong nails", kc_how_to_use: "Old way." }) // the typed how-to wins
    expect(r.description).toContain("Take two softgels daily") // not moved, so it stays in the text
    expect(r.organised).toEqual(["2 benefits"])
  })

  it("clears the description when it is emptied", () => {
    expect(editedContent({}, { description: "  ", details: {} })).toMatchObject({ description: "", metadata: {} })
  })
})

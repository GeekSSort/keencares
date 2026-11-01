import { tidyDescription } from "../description-tidy"

const intro = "Nature's Bounty Hair, Skin & Nails 250 Softgels is a premium beauty supplement from the USA, formulated with Biotin and Vitamins C & E to help support healthier hair, skin and nails."

describe("tidyDescription", () => {
  it("moves benefits, how to use, ingredients and warnings into their own fields", () => {
    const r = tidyDescription(
      `Product Description\n\n${intro}\n\nKey Benefits\n\n- Supports healthy-looking hair*\n\n- Helps maintain strong nails*\n\n- Supports vibrant skin*\n\nHow to Use:\n\nTake 2 softgels daily with a meal.\n\nKey Ingredients\n\nBiotin, Hyaluronic Acid, Argan Oil\n\nWarnings\n\nKeep out of reach of children.`
    )
    expect(r.highlights).toEqual(["Supports healthy-looking hair*", "Helps maintain strong nails*", "Supports vibrant skin*"])
    expect(r.how).toBe("Take 2 softgels daily with a meal.")
    expect(r.ingredients).toBe("Biotin, Hyaluronic Acid, Argan Oil")
    expect(r.warnings).toBe("Keep out of reach of children.")
    expect(r.description).toBe(intro) // the generic heading is gone, the moved sections are gone
  })

  it("understands Bangla headings, and a warning that is only a heading", () => {
    const r = tidyDescription(
      "Dove Beauty Cream Bar ত্বককে নরম ও মসৃণ রাখার জন্য পারফেক্ট সমাধান। হালকা ও ক্রিমি ফর্মুলা ত্বককে শুষ্কতা থেকে রক্ষা করে এবং দৈনন্দিন ব্যবহারের জন্য নিরাপদ।\n\nমূল উপকারিতা\n\n✔ ত্বককে নরম ও মসৃণ রাখে\n\n✔ হালকা হাইড্রেশন প্রদান করে\n\nব্যবহারের নিয়ম\n\nভেজা ত্বকে লাগিয়ে ধুয়ে ফেলুন।\n\nচোখে লাগবেন না\n\nIrritation হলে ব্যবহার বন্ধ করুন"
    )
    expect(r.highlights).toEqual(["ত্বককে নরম ও মসৃণ রাখে", "হালকা হাইড্রেশন প্রদান করে"])
    expect(r.how).toBe("ভেজা ত্বকে লাগিয়ে ধুয়ে ফেলুন।")
    expect(r.warnings).toBe("চোখে লাগবেন না\nIrritation হলে ব্যবহার বন্ধ করুন")
  })

  it("drops writer's scaffolding and keyword lists, and gives who it is for its own field", () => {
    const r = tidyDescription(
      `${intro}\n\nWho Should Use\n\nAdults who want comfortable hair and skin care as part of a balanced routine every day.\n\nFocus Keywords\n\n- hair vitamins bangladesh\n\n- biotin price\n\nBangladesh SEO Boost Section\n\nBuy original biotin in Dhaka at the best price.\n\nKeywords Included:\n\n- one\n\n- two\n\nBest price in Bangladesh`
    )
    expect(r.who).toBe("Adults who want comfortable hair and skin care as part of a balanced routine every day.")
    expect(r.description).not.toContain("Who Should Use")
    expect(r.description).not.toMatch(/keyword|seo boost|biotin price|Dhaka at the best|price in bangladesh/i)
    expect(r.notes.join(" ")).toMatch(/dropped "Focus Keywords"/)
  })

  it("turns an FAQ section into questions, from Q/A lines or from question headings", () => {
    const r = tidyDescription(
      `${intro}\n\nFAQ Section\n\nQ: Is it suitable for vegetarians?\n\nA: Yes, the softgel shell is made from vegetable-based ingredients.\n\nQ: Can I take it with other vitamins?\n\nA: Usually yes, but ask your doctor if you take other medicines.`
    )
    expect(r.faq).toEqual([
      { q: "Is it suitable for vegetarians?", a: "Yes, the softgel shell is made from vegetable-based ingredients." },
      { q: "Can I take it with other vitamins?", a: "Usually yes, but ask your doctor if you take other medicines." },
    ])
    expect(r.description).toBe(intro)
    const h = tidyDescription(`${intro}\n\nFAQ\n\nIs it original?\n\nYes, it is imported by an authorised distributor and has a batch number.\n\nHow long does a bottle last?\n\nAbout 60 days when used as directed on the label.`)
    expect(h.faq.map((x) => x.q)).toEqual(["Is it original?", "How long does a bottle last?"])
  })

  it("does not move a section when that field is already filled", () => {
    const r = tidyDescription(`${intro}\n\nHow to use\n\nTake one capsule daily with water after a meal, or as advised.`, { how: "Already written by the owner." })
    expect(r.how).toBe("")
    expect(r.description).toContain("Take one capsule daily")
  })

  it("leaves everything in the description when too little would be left", () => {
    const r = tidyDescription("Key Benefits\n\n- Strong bones\n\n- Healthy joints\n\nHow to use\n\nOne tablet daily.")
    expect(r.highlights).toEqual([])
    expect(r.how).toBe("")
    expect(r.description).toContain("Strong bones")
    expect(r.notes).toContain("kept everything in the description")
  })

  it("handles a dash on its own line and doubled bullets", () => {
    const r = tidyDescription(`${intro}\n\nKey Benefits\n\n-\n\n• Boosts energy and stamina\n\n-\n\n• Supports muscle strength\n\nHow to use\n\nTake one capsule daily after a meal with a full glass of water.`)
    expect(r.highlights).toEqual(["Boosts energy and stamina", "Supports muscle strength"])
    expect(r.description).not.toMatch(/(^|\n)-\s*(\n|$)|• •/)
  })

  it("gives the same text when run again on its own output", () => {
    const first = tidyDescription(`Product Description\n\n${intro}\n\nWho Should Use\n\nAdults who want comfortable hair and skin care as part of a balanced routine.\n\nKey Benefits\n\n- Strong nails\n\n- Healthy hair`)
    const again = tidyDescription(first.description)
    expect(again.description).toBe(first.description)
  })

  it("reads headings written as bullets, and drops the SEO section and the keyword lines at the top", () => {
    const raw = `ketoconazole soap Bangladesh\n\nantifungal soap BD\n\nbest soap for fungal infection BD\n\n• Introduction\n\nKetoconazole 1% Soap is a medicated soap that helps with skin infection, dandruff and acne in humid weather.\n\n• Key Benefits\n• Reduces itching and irritation\n• Helps control dandruff\n• Deep cleansing effect\n• Key Ingredients\n\nKetoconazole 1%\n\nSoap base\n\n• How to Use\n\nWet the area\n\nLather for 2 to 3 minutes\n\nRinse with clean water\n\n• Bangladesh context (SEO Boost Section)\n\nHeat and humidity make fungal infection common here and this soap helps keep it under control.\n\n• Who Should Use\n\nPeople with fungal infection\n\nAcne prone skin\n\n• Warnings\n\nDo not use near the eyes\n\nFAQ Section\n\nQ1: Is it safe for daily use?👉 Yes, it can be used as needed, but ask a doctor.`
    const r = tidyDescription(raw)
    expect(r.highlights).toEqual(["Reduces itching and irritation", "Helps control dandruff", "Deep cleansing effect"]) // an item that mentions irritation is not a warning
    expect(r.ingredients).toBe("Ketoconazole 1%\nSoap base")
    expect(r.how).toBe("Wet the area\nLather for 2 to 3 minutes\nRinse with clean water") // short lines inside a bulleted section are its text, not new headings
    expect(r.who).toBe("People with fungal infection\nAcne prone skin")
    expect(r.warnings).toBe("Do not use near the eyes")
    expect(r.description).toBe("Ketoconazole 1% Soap is a medicated soap that helps with skin infection, dandruff and acne in humid weather.")
    expect(r.faq).toEqual([{ q: "Is it safe for daily use?", a: "Yes, it can be used as needed, but ask a doctor." }]) // a plain "FAQ Section" title still counts
    expect(r.notes).toContain("keyword lines")
  })

  it("adds a repeated section (the same text in a second language) to the first, and reads Q and answer on one line", () => {
    const raw = `${intro}\n\nWho Should Use\n\nযাদের ত্বকে সমস্যা আছে\n\nWho Should Use\n\nPeople with sensitive skin problems\n\nFAQ Section\n\nQ1: Is it safe for daily use?👉 Yes, it can be used as needed, but ask a doctor.\n\nQ2: Can it be used on the scalp?👉 Only if a doctor recommends it.`
    const r = tidyDescription(raw)
    expect(r.who).toBe("যাদের ত্বকে সমস্যা আছে\n\nPeople with sensitive skin problems")
    expect(r.faq).toEqual([
      { q: "Is it safe for daily use?", a: "Yes, it can be used as needed, but ask a doctor." },
      { q: "Can it be used on the scalp?", a: "Only if a doctor recommends it." },
    ])
    expect(r.description).toBe(intro)
  })
})

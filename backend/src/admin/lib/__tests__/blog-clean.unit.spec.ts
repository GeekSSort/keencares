import { cleanMarkdown } from "../blog-clean"
import { banglaShare, blogChecks, blogOutline } from "../blog-check"

const para = "এটি একটি দীর্ঘ অনুচ্ছেদ যেখানে আমরা বিষয়টি ব্যাখ্যা করছি এবং পাঠককে বুঝিয়ে বলছি কেন এটি গুরুত্বপূর্ণ।"

describe("cleanMarkdown", () => {
  it("turns bullet characters into a tight list and a short plain line into a heading", () => {
    const out = cleanMarkdown(`${para}\n\nMagnesium কেন গুরুত্বপূর্ণ?\n\n${para}\n\nবিশেষ করে এটি কাজ করে :\n\n•      স্নায়ুতন্ত্রকে স্বাভাবিক রাখতে\n\n•      পেশি শিথিল করতে\n`)
    expect(out).toContain("\n\n## Magnesium কেন গুরুত্বপূর্ণ?\n\n")
    expect(out).toContain("**বিশেষ করে এটি কাজ করে :**\n\n- স্নায়ুতন্ত্রকে স্বাভাবিক রাখতে\n- পেশি শিথিল করতে\n")
  })

  it("uses a bold-only line and a numbered line on its own as headings, one level under existing ## headings", () => {
    const out = cleanMarkdown(`## Main part\n\n${para}\n\n**First point**\n\n${para}\n\n১. Second point\n\n${para}\n`)
    expect(out).toContain("## Main part")
    expect(out).toContain("### First point")
    expect(out).toContain("#### 2. Second point".replace("2", "1"))
  })

  it("ranks headings so the highest is ## with no skipped level, and sets a sentence back to text", () => {
    const sentence = "এটি পুরো একটি বাক্য যা ভুল করে শিরোনাম হিসেবে বসানো হয়েছে এবং এটি অনেক লম্বা, তাই এটি শিরোনাম হতে পারে না কারণ এটি একটি অনুচ্ছেদ। " + para
    const out = cleanMarkdown(`# Big\n\n### Small\n\n#### ${sentence}\n`)
    expect(out).toContain("## Big")
    expect(out).toContain("### Small")
    expect(out).not.toMatch(/#### /)
    expect(out).toContain(sentence)
  })

  it("does not make a heading of a line that ends a sentence, is a link, or is followed by another short line", () => {
    const out = cleanMarkdown(`${para}\n\nএটি একটি ছোট বাক্য।\n\n👉 Original product at [Keencares](/)\n\nShort one\n\nShort two\n\n${para}\n`)
    expect(out).not.toContain("# এটি একটি ছোট বাক্য")
    expect(out).not.toContain("# 👉")
    expect(out).not.toContain("# Short one") // two short lines in a row are a list of items, not a heading
  })

  it("removes empty table columns and stray bold marks", () => {
    const out = cleanMarkdown("|  |  | **Feature** | **Details** |\n| --- | --- | --- | --- |\n|  |  | Name | Neocell |\n\n**কেন** **NOW Foods** **বেছে নেবেন****?**\n")
    expect(out).toContain("| Feature | Details |\n| --- | --- |\n| Name | Neocell |")
    expect(out).not.toMatch(/\*\*\?|\*\*\*\*/)
  })

  it("removes an empty heading and a bold mark left in front of a picture", () => {
    const out = cleanMarkdown(`##\u00a0\n\n## Real heading\n\n${para}\n\n**![](https://x/y.webp)\n`)
    expect(out.startsWith("## Real heading")).toBe(true)
    expect(out).toContain("\n![](https://x/y.webp)")
    expect(out).not.toContain("**")
  })

  it("gives the same text when run twice", () => {
    const messy = `${para}\n\nMagnesium কেন গুরুত্বপূর্ণ?\n\n${para}\n\nউপকারিতা:\n\n•   এক\n\n•   দুই\n\n**Bold heading**\n\n${para}\n\n১. Numbered heading\n\n${para}\n`
    const once = cleanMarkdown(messy)
    expect(cleanMarkdown(once)).toBe(once)
  })
})

describe("blogChecks", () => {
  const post = { title: "Magnesium Glycinate for sleep: what the research says", excerpt: "", content: "", cover_image: "", tags: [], seo_title: "", seo_description: "", lang: "en" as const }

  it("lists what is missing on an empty post and counts the words", () => {
    const r = blogChecks(post)
    expect(r.words).toBe(0)
    expect(r.checks.find((c) => c.id === "cover")!.ok).toBe(false)
    expect(r.checks.find((c) => c.id === "excerpt")!.ok).toBe(false)
  })

  it("passes a well-formed post", () => {
    const body = Array.from({ length: 4 }, (_, i) => `## Part ${i + 1}\n\n${"word ".repeat(90)}\n\n- one\n- two\n`).join("\n") + "\nSee [the product](/products/now-magnesium)."
    const r = blogChecks({
      ...post,
      content: body,
      excerpt: "A clear guide to magnesium glycinate for sleep: what it does, who should take it and what the research says about it.",
      cover_image: "https://x/y.jpg",
      tags: ["magnesium", "sleep"],
      seo_description: "A clear guide to magnesium glycinate for sleep: what it does, who should take it, how much to take and what the research says.",
    })
    expect(r.checks.filter((c) => !c.ok).map((c) => c.id)).toEqual([])
  })

  it("flags a very long paragraph and a language that does not match the text", () => {
    const r = blogChecks({ ...post, lang: "en", content: `${"শব্দ ".repeat(150)}\n` })
    expect(r.checks.find((c) => c.id === "paragraphs")!.ok).toBe(false)
    expect(r.checks.find((c) => c.id === "lang")!.ok).toBe(false)
    expect(banglaShare("শব্দ")).toBe(1)
  })

  it("builds the outline readers will see (## and ###)", () => {
    expect(blogOutline("## A\n\ntext\n\n### B\n\n#### C\n\n## **D**")).toEqual([
      { level: 2, text: "A" },
      { level: 3, text: "B" },
      { level: 2, text: "D" },
    ])
  })
})

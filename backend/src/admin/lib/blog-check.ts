/**
 * "Before you publish": what a good article on this shop has, worked out from the post being edited. Pure, so it is tested.
 * The reader's contents list shows the `##` headings, so the outline below is what readers will see on the left.
 */
export type PostDraft = {
  title: string
  excerpt: string
  content: string
  cover_image: string
  tags: string[]
  seo_title: string
  seo_description: string
  lang: "en" | "bn"
}
export type Check = { id: string; ok: boolean; label: string; hint: string }
export type Outline = { level: 2 | 3; text: string }

const words = (s: string) => s.split(/\s+/).filter(Boolean).length
const plain = (s: string) => s.replace(/[*_`>#]|\[([^\]]*)\]\([^)]*\)/g, "$1")

export function blogOutline(content: string): Outline[] {
  return content
    .split("\n")
    .flatMap((l) => {
      const m = l.match(/^(#{2,3})\s+(.+)$/)
      return m ? [{ level: m[1].length as 2 | 3, text: plain(m[2]).trim() }] : []
    })
}

/** How much of the letters are Bangla, 0 to 1. */
export function banglaShare(text: string): number {
  const letters = text.match(/\p{L}/gu) ?? []
  if (!letters.length) return 0
  return letters.filter((c) => /[ঀ-৿]/.test(c)).length / letters.length
}

export function blogChecks(p: PostDraft): { checks: Check[]; words: number; minutes: number; outline: Outline[] } {
  const n = words(p.content)
  const outline = blogOutline(p.content)
  const h2 = outline.filter((o) => o.level === 2).length
  const blocks = p.content.split(/\n\s*\n/).map((b) => b.trim()).filter((b) => b && !/^(#|-|\d+\.|\||>|!\[)/.test(b))
  const longBlocks = blocks.filter((b) => words(b) > 110).length
  const seoTitle = (p.seo_title || p.title).trim()
  const seoDesc = (p.seo_description || p.excerpt).trim()
  const ex = p.excerpt.trim().length
  const bn = banglaShare(`${p.title} ${p.content}`)
  const longEnough = n >= 300

  const checks: Check[] = [
    { id: "length", ok: longEnough, label: "Long enough", hint: `${n} words. Aim for 600 or more; under 300 is too thin for a guide.` },
    { id: "sections", ok: !longEnough || h2 >= 2, label: "Split into sections", hint: `${h2} heading${h2 === 1 ? "" : "s"}. Use H2 for each main part, about one per 300 words.` },
    { id: "paragraphs", ok: longBlocks === 0, label: "Short paragraphs", hint: longBlocks ? `${longBlocks} paragraph${longBlocks === 1 ? " is" : "s are"} over 110 words. Split them.` : "No paragraph is too long." },
    { id: "lists", ok: !longEnough || /(^|\n)(- |\d+\. )/.test(p.content), label: "Uses a list", hint: "Symptoms, benefits and steps read better as a bulleted list." },
    { id: "link", ok: /\]\((\/|https?:\/\/[^)]*keencares\.com\/)(bd\/)?products\//.test(p.content), label: "Links to a product", hint: "Link the product you recommend, like /products/<name>, so readers can buy it." },
    { id: "excerpt", ok: ex >= 80 && ex <= 200, label: "Summary", hint: ex ? `${ex} characters. 80 to 200 reads best on the card.` : "Missing. It shows under the title and on the blog list." },
    { id: "cover", ok: !!p.cover_image, label: "Cover image", hint: "Missing. Any shape works; keep text away from the edges." },
    { id: "tags", ok: p.tags.length >= 2 && p.tags.length <= 6, label: "2 to 6 tags", hint: `${p.tags.length} tag${p.tags.length === 1 ? "" : "s"}. Reuse topics other posts have; the blog page lists the most used.` },
    { id: "seo-title", ok: seoTitle.length >= 20 && seoTitle.length <= 60, label: "Search title", hint: `${seoTitle.length} characters. Google shows about 60.` },
    { id: "seo-desc", ok: seoDesc.length >= 110 && seoDesc.length <= 160, label: "Search description", hint: `${seoDesc.length} characters. Aim for 110 to 160.` },
    {
      id: "lang",
      ok: n < 20 || (bn > 0.3) === (p.lang === "bn"),
      label: "Language matches",
      hint: bn > 0.3 ? "The text is Bangla: set the language to Bangla." : "The text is English: set the language to English.",
    },
  ]
  return { checks, words: n, minutes: Math.max(1, Math.round(n / 200)), outline }
}

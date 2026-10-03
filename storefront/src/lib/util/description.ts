export type DescBlock = { type: "h" | "p"; text: string } | { type: "ul"; items: string[] }

const BULLET = /^\s*(?:[•●▪◦✔✅✓*]|[-–]\s)\s*/
const KEYWORDS = /^(?:keywords?(?:\s+included)?|কীওয়ার্ড\S*)\s*[:：]?/i
const TITLE = /^(?:title|product name|পণ্যের নাম)\s*[:：]?$/i

/**
 * Turns an imported plain-text description into headings, paragraphs and lists.
 * Drops what was written for search engines, not buyers: the repeated title, keyword lists and stale "price in Bangladesh" lines.
 */
export function parseDescription(raw: string): DescBlock[] {
  const lines = raw
    .replace(/\r/g, "")
    .replace(/([•●▪◦✔✅✓])[ \t]*\n+/g, "$1 ") // a bullet alone on its line belongs to the next line
    .replace(/(\S)[ \t]*([✔✅✓])/g, "$1\n$2") // "✔ one✔ two" on one line
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)

  const kept: string[] = []
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]
    if (TITLE.test(l)) {
      i++ // the next line repeats the page heading
      continue
    }
    if (KEYWORDS.test(l)) {
      while (BULLET.test(lines[i + 1] || "")) i++
      continue
    }
    if (/price in bangladesh/i.test(l)) continue
    kept.push(l)
  }

  // "Brand: Dove" is a fact, not a heading
  const isHeading = (l: string, next?: string) =>
    !!next && !BULLET.test(l) && l.length <= 70 && !/[.।!,;:…—–-]$/.test(l) && !/[:：]\s/.test(l)

  const blocks: DescBlock[] = []
  kept.forEach((l, i) => {
    const last = blocks[blocks.length - 1]
    if (BULLET.test(l)) {
      const item = l.replace(BULLET, "")
      if (last?.type === "ul") last.items.push(item)
      else blocks.push({ type: "ul", items: [item] })
    } else {
      const next = kept[i + 1]
      // two short lines in a row are text, not two headings
      const h = isHeading(l, next) && !(next && isHeading(next, kept[i + 2]) && last?.type === "h")
      blocks.push({ type: h ? "h" : "p", text: l })
    }
  })
  return blocks
}

/** Splits the blocks into what shows first and what sits behind "Read more". Short descriptions are not split. */
export function splitDescription(blocks: DescBlock[], lead = 500): [DescBlock[], DescBlock[]] {
  const size = (b: DescBlock) => (b.type === "ul" ? b.items.join("").length : b.text.length)
  if (blocks.reduce((n, b) => n + size(b), 0) < lead * 1.6) return [blocks, []]
  let n = 0
  let cut = 0
  while (cut < blocks.length && n < lead) n += size(blocks[cut++])
  while (cut > 1 && blocks[cut - 1].type === "h") cut-- // never end the lead on a heading
  return [blocks.slice(0, cut), blocks.slice(cut)]
}

/**
 * Tidies a product description that was pasted from Shopify or a writer's draft, and moves what is already written into the
 * product page's own sections. It never invents text: everything in the result was in the description.
 *
 *  - writer's scaffolding is dropped ("Focus keywords", "SEO boost section", "Conversion boosters", "Product title", keyword
 *    lists, "price in Bangladesh" lines)
 *  - a "Key benefits" / "Key features" list becomes the highlights, "How to use" / "Dosage" the how-to, "Ingredients" the
 *    ingredients, "Warnings" / "Precautions" the warnings, and question-and-answer pairs the product's FAQ
 *  - "Who should use" / "Suitable for" becomes its own section (who), so it is not one more block inside the description
 *  - a heading written as a bullet ("• Key Benefits") counts as a heading when it is a known section title
 *  - a run of search keywords at the top ("best soap for acne BD") is dropped
 *  - generic headings ("Introduction", "Product description") are removed; the rest of the text keeps its headings and lists
 * A section is only moved when that field is empty on the product, and nothing is moved if too little text would be left.
 * Pure; run by `yarn tidy-descriptions` (dry run unless told to apply).
 */
export type Existing = { highlights?: string | null; how?: string | null; ingredients?: string | null; warnings?: string | null; who?: string | null; faq?: unknown }
export type Tidied = {
  description: string
  highlights: string[]
  how: string
  ingredients: string
  warnings: string
  /** "Who should use it" */
  who: string
  faq: { q: string; a: string }[]
  /** what happened, for the report */
  notes: string[]
}

const BULLET = /^\s*(?:(?:[•●▪◦✔✅✓🔹🔸➤►]\uFE0F?|\*(?!\*)|[-–]\s)\s*)+/u
const SENTENCE_END = /[.।!,;…—–-]$/
const clean = (s: string) => s.replace(/\u00a0/g, " ").replace(/[ \t]{2,}/g, " ").trim()
const key = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim()

const JUNK = /(focus keyword|seo boost|conversion|product title|meta description|\bseo\b|keywords?\b|কীওয়ার্ড|বাংলাদেশ পরিপ্রেক্ষিত)/u
const FAQ = /(^faq\b|\bfaq\b|frequently asked|সচরাচর|প্রশ্নোত্তর|জিজ্ঞাসা)/u
const GENERIC = /^(introduction|product description|full product description|product short description|short description|description|overview|product overview|about this product)$/
// a bulleted line that is really a section title: only known titles count, so "• Reduces itching and irritation" stays a list item
const BULLET_TITLE = /^(?:(?:introduction|overview|key benefits?|benefits?|key features|features|how to use(?: it)?|directions?(?: for use)?|dosage|key ingredients?|ingredients?|who (?:can|should) use(?: it)?|who is it for|suitable for|warnings?|precautions?|faq|frequently asked questions)\b.{0,20}|(?:সতর্কতা|উপকারিতা|প্রধান উপকারিতা|কীভাবে ব্যবহার করবেন|ব্যবহারের নিয়ম|কার জন্য|উপাদান).{0,20}|.{0,40}\bseo\b.{0,30})$/iu
// a line of search keywords: short, no full stop, and says where or what to buy
const KEYWORD_LINE = /\b(?:bangladesh|bd|dhaka|price|buy|online|best|near me)\b/i
const WHO = /(who should|suitable for|কার জন্য|উপযোগী|উপযুক্ত)/u
const HOW = /(how to use|how to take|directions?|dosage|\busage\b|কীভাবে ব্যবহার|ব্যবহার পদ্ধতি|ব্যবহারের নিয়ম|ব্যবহারের নির্দেশ|ব্যবহারবিধি|সেবনবিধি|সেবনের নিয়ম)/u
const INGREDIENTS = /(ingredient|উপাদান)/u
const WARNINGS = /(warning|precaution|safety|side effect|সতর্কতা|পার্শ্বপ্রতিক্রিয়া|চোখে লাগবেন না|irritation)/u
// a heading that is only the name of the section ("Warnings"); any other warning heading is itself part of the warning
const WARNING_TITLE = /^(warnings?|precautions?|safety( information)?|side effects?|সতর্কতা|পার্শ্বপ্রতিক্রিয়া|সতর্কতা ও পরামর্শ)$/u
const BENEFITS = /(benefit|key features|features|উপকারিতা|বৈশিষ্ট্য)/u

type Sec = { heading: string | null; lines: string[]; /** a known title written as a bullet: whatever follows it is its text */ titled?: boolean }

function toLines(raw: string): string[] {
  return raw
    .replace(/\r/g, "")
    .replace(/\uFE0F/g, "") // the "make it an emoji" mark after ✔️
    .replace(/(^|\n)[ \t]*[-–][ \t]*\n+(?=[ \t]*(?:[•●▪◦✔✅✓]|[-–][ \t]))/g, "$1") // a dash alone before a bulleted line is noise
    .replace(/(^|\n)[ \t]*[-–][ \t]*\n+/g, "$1- ") // a dash alone on its line belongs to the next line
    .replace(/([•●▪◦✔✅✓])[ \t]*\n+/g, "$1 ") // so does a bullet
    .replace(/([^\s\-–•●▪◦*])[ \t]*([✔✅✓])/g, "$1\n$2") // "✔ one✔ two" on one line (not "- ✔ one")
    .split("\n")
    .map(clean)
    .filter(Boolean)
}

function sections(lines: string[]): Sec[] {
  const title = (x: string) => BULLET.test(x) && BULLET_TITLE.test(x.replace(BULLET, "").replace(/[:：]$/, "").trim())
  const bulletDoc = lines.filter(title).length >= 2
  const isHeading = (l: string, next?: string) => {
    if (next && BULLET.test(l)) return title(l)
    // a text whose sections are bulleted titles has no other headings: its plain lines are all text
    if (!next || l.length > 80 || title(next)) return false
    if (bulletDoc && !BULLET_TITLE.test(l.replace(/[:：]$/, "").trim())) return false // only a known title is a heading there
    const bare = l.replace(/[:：]$/, "")
    return !SENTENCE_END.test(bare) && !/[:：]\s/.test(bare)
  }
  const out: Sec[] = [{ heading: null, lines: [] }]
  lines.forEach((l, i) => {
    const next = lines[i + 1]
    // two short lines in a row are text, not two headings; a bullet-less short line before a bullet is a heading
    const cur = out[out.length - 1]
    if (isHeading(l, next) && !(cur.titled && !cur.lines.length && !BULLET.test(l)) && !(next && isHeading(next, lines[i + 2]) && !cur.lines.length && cur.heading)) {
      out.push({ heading: l.replace(/^[\p{Extended_Pictographic}\s\d.)•-]+/u, "").replace(/[:：]$/, "").trim() || l, lines: [], titled: BULLET.test(l) })
    } else out[out.length - 1].lines.push(l)
  })
  return out.filter((s) => s.heading || s.lines.length)
}

const items = (lines: string[]) => lines.map((l) => l.replace(BULLET, "").trim()).filter(Boolean)

/** Question-and-answer pairs: "Q: …? A: …", a "…?" line followed by its answer, or a "…?" heading with the answer under it. */
function pairs(lines: string[]): { q: string; a: string }[] {
  const out: { q: string; a: string }[] = []
  let cur: { q: string; a: string[] } | null = null
  const flush = () => {
    if (cur && cur.a.join(" ").trim().length >= 10) out.push({ q: cur.q, a: cur.a.join(" ").trim() })
    cur = null
  }
  for (const raw of lines) {
    const l = raw.replace(BULLET, "").trim()
    // "Q1: Is it safe?👉 Yes, ..." all on one line
    const one = l.match(/^(?:(?:q(?:uestion)?|প্রশ্ন)\s*\d*\s*[.:)\-–]\s*|\d+\s*[.)]\s*)?(.+?[?？])\s*(?:👉|➡️?|→)\s*(.+)$/iu)
    if (one) {
      flush()
      cur = { q: one[1].trim(), a: [one[2].trim()] }
      continue
    }
    const q = l.match(/^(?:(?:q(?:uestion)?|প্রশ্ন)\s*\d*\s*[.:)\-–]\s*|\d+\s*[.)]\s*)?(.+?[?？])\s*$/i) || l.match(/^(?:q(?:uestion)?|প্রশ্ন)\s*\d*\s*[.:)\-–]\s*(.+)$/i)
    if (q) {
      flush()
      cur = { q: q[1].trim(), a: [] }
    } else if (cur) cur.a.push(l.replace(/^(?:a(?:nswer)?|উত্তর|ans)\s*[.:)\-–]\s*/i, "").replace(/^[\p{Extended_Pictographic}\uFE0F\s]+/u, ""))
  }
  flush()
  return out
}

function render(secs: Sec[]): string {
  return secs
    .map((s) => {
      const body = s.lines.map((l) => (BULLET.test(l) ? `• ${l.replace(BULLET, "")}` : l)).join("\n\n").replace(/(• [^\n]+)\n\n(?=• )/g, "$1\n")
      return [s.heading, body].filter(Boolean).join("\n\n")
    })
    .filter(Boolean)
    .join("\n\n")
    .trim()
}

export function tidyDescription(raw: string, existing: Existing = {}): Tidied {
  const notes: string[] = []
  const lines = toLines(raw || "").filter((l) => !/price in bangladesh/i.test(l))
  // keyword lists: the "Keywords Included:" line and the bullets that follow it
  const kept: string[] = []
  // search keywords at the very top, one per line
  let lead = 0
  while (lead < lines.length && lines[lead].length <= 60 && !BULLET.test(lines[lead]) && !SENTENCE_END.test(lines[lead]) && KEYWORD_LINE.test(lines[lead])) lead++
  if (lead >= 3) notes.push("keyword lines")
  else lead = 0
  for (let i = lead; i < lines.length; i++) {
    if (/^(?:keywords?(?:\s+included)?|কীওয়ার্ড\S*)\s*[:：]?/i.test(lines[i])) {
      notes.push("keyword list")
      while (BULLET.test(lines[i + 1] || "")) i++
      continue
    }
    kept.push(lines[i])
  }

  const secs = sections(kept)
  const out: Tidied = { description: "", highlights: [], how: "", ingredients: "", warnings: "", who: "", faq: [], notes }
  const keep: Sec[] = []
  let inFaq = false
  const has = (v: unknown) => (Array.isArray(v) ? v.length > 0 : !!String(v ?? "").trim())

  for (const s of secs) {
    const k = s.heading ? key(s.heading) : ""
    const body = s.lines
    if (s.heading && JUNK.test(k)) { notes.push(`dropped "${s.heading}"`); inFaq = false; continue }
    if (s.heading && FAQ.test(k)) {
      inFaq = true
      const p = pairs(body)
      if (p.length) { out.faq.push(...p); notes.push(`${p.length} question${p.length === 1 ? "" : "s"}`) } else if (body.length) keep.push(s)
      continue
    }
    // a question as a heading, right after the FAQ heading, with its answer under it
    if (inFaq && s.heading && /[?？]$/.test(s.heading) && body.length) {
      const p = pairs([s.heading, ...body])
      if (p.length) { out.faq.push(...p); continue }
    }
    inFaq = false
    if (s.heading && GENERIC.test(k)) { keep.push({ heading: null, lines: body }); continue }
    if (s.heading && WHO.test(k) && !GENERIC.test(k)) {
      const text = body.map((l) => l.replace(BULLET, "")).join("\n").trim()
      if (text && !has(existing.who)) { out.who = out.who ? `${out.who}\n\n${text}` : text; notes.push("who can use"); continue }
    }
    if (s.heading && !WHO.test(k)) {
      const text = body.map((l) => l.replace(BULLET, "")).join("\n").trim()
      // a section that comes twice (often the same text in two languages) adds to the first one instead of staying behind in the description
      const add = (cur: string, more: string) => (cur ? `${cur}\n\n${more}` : more)
      if (HOW.test(k) && text && !has(existing.how)) { out.how = add(out.how, text); notes.push("how to use"); continue }
      if (INGREDIENTS.test(k) && text && !has(existing.ingredients)) { out.ingredients = add(out.ingredients, text); notes.push("ingredients"); continue }
      if (WARNINGS.test(k) && !has(existing.warnings)) {
        // "Do not use on broken skin" is a warning by its heading, so the heading stays
        out.warnings = add(out.warnings, WARNING_TITLE.test(k) ? text || s.heading : [s.heading, text].filter(Boolean).join("\n"))
        notes.push("warnings")
        continue
      }
      if (BENEFITS.test(k) && !has(existing.highlights) && !out.highlights.length) {
        const list = items(body).filter((x) => x.length <= 160).slice(0, 8)
        if (list.length >= 2 && list.length === items(body).length) { out.highlights = list; notes.push("highlights"); continue }
      }
    }
    keep.push(s)
  }

  const description = render(keep)
  // too little left to stand on its own: leave the text where it was, only without the scaffolding
  if (description.length < 60 && (out.how || out.ingredients || out.warnings || out.who || out.highlights.length)) {
    const plain = secs.filter((s) => !(s.heading && (JUNK.test(key(s.heading)) || FAQ.test(key(s.heading)))))
    return { description: render(plain), highlights: [], how: "", ingredients: "", warnings: "", who: "", faq: out.faq, notes: [...notes, "kept everything in the description"] }
  }
  return { ...out, description }
}

/**
 * Tidies text pasted from Word, Google Docs or an old website into the Markdown the shop's article page reads:
 * real `##` headings and `-` lists instead of plain short lines and bullet characters. Pure (no browser, no network), so it
 * is tested. Running it twice gives the same text.
 *
 * What it does:
 *  - "•", "·" and "* " bullets become `- ` lists, and the blank lines between list items go
 *  - Bangla numbering ("১.") becomes 1. so Markdown sees a list
 *  - a short line on its own, with no full stop, followed by real text or a list, becomes a heading (`##`; `###` when
 *    the text already has `##` headings); the same for a bold-only line and a numbered line standing on its own
 *  - existing headings are ranked so the highest is `##` and no level is skipped (the article page already shows the title as the main heading)
 *  - a sentence set as a heading goes back to being text
 *  - tables lose their empty columns
 *  - a short line ending in ":" right before a list is made bold, as the list's introduction
 *  - empty headings, stray `**` marks, non-breaking spaces and runs of blank lines are removed
 */
const BN_DIGITS = "০১২৩৪৫৬৭৮৯"
const END = /[।.!:;,—–\-”"”)\]]$/
const EMOJI = /^[\u{1F300}-\u{1FAFF}☀-➿⭐✅❌]/u
const BULLET = /^[•·●▪◦‣]\s*\S/

const stripMd = (s: string) => s.replace(/\*\*|__/g, "").trim()
const cleanInline = (s: string) => s.replace(/\u00a0|&nbsp;/g, " ").replace(/[ \t]{2,}/g, " ").trim()
const isTable = (l: string) => l.trimStart().startsWith("|")
const isHeading = (l: string) => /^#{1,6} /.test(l)

function fixTable(block: string[]): string[] {
  const rows = block.map((l) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim()))
  const n = Math.max(...rows.map((r) => r.length))
  for (const r of rows) while (r.length < n) r.push("")
  const sep = rows.map((r, i) => (r.every((c) => /^:?-{3,}:?$/.test(c) || c === "") && r.some((c) => c) ? i : -1)).filter((i) => i >= 0)
  const keep = [...Array(n).keys()].filter((j) => rows.some((r, i) => !sep.includes(i) && r[j]))
  const out: string[] = []
  rows.forEach((r, i) => {
    if (sep.includes(i)) return
    out.push("| " + keep.map((j) => (i === 0 ? stripMd(r[j]) : r[j])).join(" | ") + " |")
    if (i === 0) out.push("| " + keep.map(() => "---").join(" | ") + " |")
  })
  return out
}

export function cleanMarkdown(input: string): string {
  let md = input.replace(/\r/g, "")
  md = md.replace(/\*\*(\s*)\*\*/g, "$1") // two bold runs side by side become one
  md = md.replace(/\*\*\s*([?!:।.…]+)\s*\*\*/g, "$1") // bold around punctuation only
  md = md.replace(/^\\\*\s+/gm, "- ").replace(/\\\*\\\*/g, "**").replace(/\\\*/g, "*") // escaped asterisks
  md = md.replace(/^#{1,6}[ \t]*$/gm, "").replace(/\*\*(!\[)/g, "$1") // an empty heading, and a bold mark left in front of a picture

  let lines = md.split("\n").map((l) => (isTable(l) ? l : cleanInline(l)))
  lines = lines.map((l) => (/^#{1,6}$/.test(l) ? "" : l)) // an empty heading (it may only have shown its space after cleaning)
  lines = lines.map((l) => (BULLET.test(l) ? l.replace(/^[•·●▪◦‣]\s*/, "- ") : l)).map((l) => l.replace(/^\*\s+/, "- "))
  lines = lines.map((l) => {
    const m = l.match(/^([০-৯]+)[.)]\s+(.*)/)
    return m ? `${parseInt([...m[1]].map((c) => BN_DIGITS.indexOf(c)).join(""), 10)}. ${m[2]}` : l
  })

  const atxOf = () => lines.flatMap((l, i) => (isHeading(l) ? [[i, l.match(/^#+/)![0].length] as const] : []))

  // a whole sentence set as a heading is text again
  for (const [i] of atxOf()) {
    const t = stripMd(lines[i].replace(/^#+/, "").trim())
    if (t.length > 110 || t.startsWith("-")) lines[i] = lines[i].replace(/^#{1,6}\s*-?\s*/, t.startsWith("-") ? "- " : "")
  }
  const atx = atxOf()

  const blank = (i: number) => i < 0 || i >= lines.length || lines[i].trim() === ""
  const followsText = (i: number) => {
    let j = i + 1
    while (j < lines.length && lines[j].trim() === "") j++
    if (j >= lines.length) return false
    const n = lines[j].trim()
    return n.length >= 45 || /^(- |\d+\. |\|)/.test(n)
  }
  const cands: number[] = []
  const numbered = new Set<number>()
  lines.forEach((l, i) => {
    const s = l.trim()
    if (s && blank(i - 1) && blank(i + 1) && /^\d+\.\s+\S/.test(s) && s.length <= 95 && !END.test(s) && !s.includes("](") && followsText(i)) {
      cands.push(i)
      numbered.add(i)
      return
    }
    if (!s || !blank(i - 1) || !blank(i + 1) || /^(#{1,6} |[-|>!]|\d+\.)/.test(s)) return
    if (/^\*\*[^*]+\*\*$/.test(s)) {
      const t = stripMd(s)
      if (t.length <= 100 && !/[।.!;,:：]$/.test(t)) cands.push(i)
    } else if (s.length >= 6 && s.length <= 90 && !END.test(s) && !EMOJI.test(s) && !s.includes("](") && !s.includes("**") && followsText(i)) {
      cands.push(i)
    }
  })

  // headings already there are shifted so the highest is ##; the lines found above sit one level under them
  const levels = atx.map(([, lv]) => lv)
  if (levels.length) {
    const ranked = [...new Set(levels)].sort((a, b) => a - b) // # and ### become ## and ###, with no skipped level
    for (const [i, lv] of atx) lines[i] = "#".repeat(Math.min(4, 2 + ranked.indexOf(lv))) + " " + stripMd(lines[i].replace(/^#+/, "").trim()).replace(/[:：]+$/, "")
  }
  const cl = levels.length ? "###" : "##"
  const plain = cands.filter((i) => !numbered.has(i))
  for (const i of cands) {
    const lv = cl + (numbered.has(i) && (plain.length || levels.length) && cl.length < 4 ? "#" : "")
    lines[i] = `${lv} ` + stripMd(lines[i]).replace(/[:：]+$/, "")
  }

  // tables
  const out: string[] = []
  for (let i = 0; i < lines.length; ) {
    if (isTable(lines[i])) {
      let j = i
      while (j < lines.length && isTable(lines[j])) j++
      out.push(...fixTable(lines.slice(i, j)))
      i = j
    } else out.push(lines[i++])
  }

  // tight lists, no doubled blank lines
  const res: string[] = []
  out.forEach((l, idx) => {
    if (l.trim() === "") {
      const nxt = out.slice(idx + 1).find((x) => x.trim() !== "") ?? ""
      const prv = res[res.length - 1] ?? ""
      if (prv.startsWith("- ") && nxt.startsWith("- ")) return
      if (res.length && res[res.length - 1] === "") return
    }
    res.push(l)
  })
  // a short line ending in ":" right before a list introduces it: bold
  res.forEach((l, k) => {
    const nxt = res.slice(k + 1).find((x) => x.trim() !== "") ?? ""
    if (l.trim() && /[:：]$/.test(l) && l.length <= 50 && !/^(#|-|\||>|\*\*)/.test(l) && /^(- |1\. )/.test(nxt)) res[k] = `**${l.trimEnd()}**`
  })

  return (
    res
      .join("\n")
      .replace(/([^\n])\n(#{2,4} )/g, "$1\n\n$2") // a heading needs a blank line before it
      .replace(/(^|\n)(?!- |\d+\. )([^\n]+)\n(- )/g, "$1$2\n\n$3") // so does a list
      .replace(/\n{3,}/g, "\n\n")
      .trim() + "\n"
  )
}

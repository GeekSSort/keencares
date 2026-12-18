/**
 * Finding a product by how its name sounds, for staff who type it in Bangla or spell it by ear: "ডেটল", "Detol" and "Dettol" are one word here.
 * Both the typed words and the names are cut down to their consonant sounds. It is only used when the ordinary search finds nothing.
 */
const BN: Record<string, string> = {
  "ক": "k", "খ": "k", "গ": "g", "ঘ": "g", "ঙ": "ng", "চ": "C", "ছ": "C", "জ": "j", "ঝ": "j", "ঞ": "n",
  "ট": "t", "ঠ": "t", "ড": "d", "ঢ": "d", "ণ": "n", "ত": "t", "থ": "t", "দ": "d", "ধ": "d", "ন": "n",
  "প": "p", "ফ": "f", "ব": "b", "ভ": "b", "ম": "m", "য": "j", "র": "r", "ল": "l", "শ": "s", "ষ": "s", "স": "s",
  "ড়": "r", "ঢ়": "r", "ং": "ng", "ৎ": "t",
}

/** Pure: one word as its consonant sounds. */
export function soundKey(word: string): string {
  // NFC writes ড়, ঢ় and য় as a letter and a dot: put them back to one sound each before the letters are mapped
  let s = word.normalize("NFC").toLowerCase()
    .replace(/(?:ড|ঢ)\u09BC|\u09DC|\u09DD/g, "r").replace(/য\u09BC|\u09DF|\u09CDয/g, "")
    .split("").map((c) => BN[c] ?? c).join("")
  s = s.replace(/tion/g, "sn").replace(/ph/g, "f").replace(/ch/g, "C").replace(/sh/g, "s")
    .replace(/c(?=[eiy])/g, "s").replace(/[cq]/g, "k").replace(/x/g, "ks").replace(/v/g, "b").replace(/[gz]/g, "j")
  return s.replace(/[^bCdfjklmnprst0-9]/g, "").replace(/(.)\1+/g, "$1")
}

// "mg" sounds like "omega": units of measure are not names
const UNITS = /^(mg|mcg|ml|g|gm|kg|l|iu|pcs)$/i
const words = (s: string) => s.split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean)

/** Pure: the names that sound like every typed word, the closest first. Numbers ("500") must appear as typed. */
export function soundsLike<T extends { title: string }>(q: string, rows: T[]): T[] {
  const digits = (s: string) => s.replace(/[০-৯]/g, (d) => String("০১২৩৪৫৬৭৮৯".indexOf(d)))
  const wanted = words(digits(q)).map((w) => ({ w: w.toLowerCase(), key: /^\d/.test(w) ? "" : soundKey(w) }))
  // a word with no consonant sound at all ("ও", "a") says nothing; if none is left there is nothing to look for
  const usable = wanted.filter((x) => x.key || /^\d/.test(x.w))
  if (!usable.length || !usable.some((x) => x.key.length > 1)) return []
  const scored: { row: T; score: number }[] = []
  for (const row of rows) {
    const names = words(row.title).filter((w) => !UNITS.test(w)).map((w) => ({ w: w.toLowerCase(), key: soundKey(w) }))
    let score = 0
    const all = usable.every((x) => {
      if (!x.key) return names.some((n) => n.w.startsWith(x.w)) && ++score > 0
      if (names.some((n) => n.key === x.key)) return (score += 2) > 0
      return x.key.length > 1 && names.some((n) => n.key.startsWith(x.key)) && ++score > 0
    })
    if (all) scored.push({ row, score })
  }
  return scored.sort((a, b) => b.score - a.score || a.row.title.localeCompare(b.row.title)).map((x) => x.row)
}

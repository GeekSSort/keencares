/**
 * A product's benefit lines (`kc_highlights`, one per line). A line may be "Title | one sentence": the title is the tick under the price
 * and the bold line of a big card, the sentence is the text under it on the card. A line with no "|" is only a title, as before.
 */
export function benefitParts(line: string): { title: string; text: string } {
  const i = line.indexOf(" | ")
  return i > 0 ? { title: line.slice(0, i).trim(), text: line.slice(i + 3).trim() } : { title: line.trim(), text: "" }
}

/** the lines of a stored benefit list, trimmed, empty ones dropped */
export const benefitLines = (raw: unknown): string[] =>
  String(raw || "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)

/**
 * An ingredient line as a name and what it does: "Milk thistle: a liver-support herb" or "Milk thistle - a liver-support herb".
 * Only ": " and a spaced dash split a line, so "L-glutathione 500 mg" stays one name.
 */
export function ingredientParts(line: string): { name: string; note: string } {
  const m = line.match(/^(.+?)(?::\s+|\s+[-–—]\s+)(.+)$/)
  return m ? { name: m[1].trim(), note: m[2].trim() } : { name: line.trim(), note: "" }
}

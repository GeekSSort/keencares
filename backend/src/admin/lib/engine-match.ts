/**
 * A list already loaded in the browser (every product, for a picker) narrowed by a search box, with the search engine's help: a row
 * shows when its own name has the words OR the engine found it (a misspelling, a brand, a barcode), the engine's best first, then the
 * plain matches. `ids` is null when the engine is off or still answering: the plain match alone, as before. Pure, tested.
 */
export function engineMatch<T>(rows: T[], q: string, ids: string[] | null, id: (row: T) => string, title: (row: T) => string): T[] {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return rows
  const plain = (r: T) => { const t = title(r).toLowerCase(); return words.every((w) => t.includes(w)) }
  if (!ids?.length) return rows.filter(plain)
  const rank = new Map(ids.map((x, i) => [x, i]))
  const byEngine = rows.filter((r) => rank.has(id(r))).sort((a, b) => rank.get(id(a))! - rank.get(id(b))!)
  return [...byEngine, ...rows.filter((r) => !rank.has(id(r)) && plain(r))]
}

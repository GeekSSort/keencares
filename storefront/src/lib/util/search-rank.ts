/**
 * Medusa's `q` finds the words anywhere in a product (title, description, …) and returns matches in no useful
 * order, so "vitamin c" listed calcium tablets whose description mentions it before the Vitamin C products.
 * This puts products whose name matches first; the order within a rank is kept (stable sort).
 */
// "Nature's" and "natures" are the same word to a shopper
const norm = (s: string) => s.toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim()

export function searchScore(title: string, q: string): number {
  const t = norm(title)
  const query = norm(q)
  if (!query) return 0
  if (t === query) return 100
  if (t.startsWith(query)) return 80
  if ((" " + t + " ").includes(" " + query + " ")) return 60 // the whole phrase as words
  if ((" " + t).includes(" " + query)) return 55 // a word starts with it: "v" finds Vitamin before a v inside a word
  if (t.includes(query)) return 50
  const words = query.split(" ")
  const hits = words.filter((w) => t.split(" ").some((tw) => tw.startsWith(w))).length
  return hits === words.length ? 40 : Math.round((hits / words.length) * 30)
}

export function rankBySearch<T extends { title?: string | null }>(products: T[], q: string): T[] {
  return products
    .map((p, i) => ({ p, i, s: searchScore(p.title || "", q) }))
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.p)
}

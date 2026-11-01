/**
 * Which products an article is about, for the "buy" panel next to it. Pure, so it is checked (blog-products.check.mts).
 *  1. products the article links to (`/products/<handle>`), in the order they appear
 *  2. products whose name fits the article's topics: its tags and the product words in its title
 */

// words that name a kind of page or a quality, not a product
const GENERIC = new Set(
  ("best top guide guides benefit benefits review reviews price prices buy online shop store original authentic trusted fast delivery " +
    "health healthcare care skin skincare hair beauty supplement supplements product products bangladesh dhaka ecommerce commerce " +
    "natural effective complete roadmap secrets uses side effects dose dosage how what why when which with your from that this have " +
    "blog tips men women kids baby mom daily need needs help helps works work growth loss free real fake vs and the for are not")
    .split(" ")
)

/** `/products/<handle>` links in the article's Markdown, with or without the shop's address in front. */
export function linkedProductHandles(md: string): string[] {
  const out: string[] = []
  for (const m of md.matchAll(/\]\(\s*(?:https?:\/\/[^/)\s]*keencares\.com)?\/(?:[a-z]{2}\/)?products\/([^)\s#?"]+)/gi)) {
    let h = m[1].replace(/\/$/, "")
    try {
      h = decodeURIComponent(h)
    } catch {
      /* keep it as it is */
    }
    if (h && !out.includes(h)) out.push(h)
  }
  return out
}

const latin = (s: string) => /[A-Za-z]/.test(s)
const words = (s: string) => s.split(/[^A-Za-z0-9]+/).filter(Boolean)

/** Search phrases and words that could name a product, the most specific first. */
export function productTerms(post: { title: string; tags?: string[] | null }, max = 6): string[] {
  const phrases: string[] = []
  const singles: string[] = []
  for (const tag of post.tags ?? []) {
    if (!latin(tag)) continue
    const w = words(tag)
    const keep = w.filter((x) => !GENERIC.has(x.toLowerCase()))
    // "Magnesium Glycinate", "NeoCell Super Collagen", "Vitamin C": a short tag with nothing generic in it names a product
    if (keep.length === w.length && w.length >= 2 && w.length <= 3) phrases.push(w.join(" "))
    for (const x of keep) if (x.length >= 4) singles.push(x)
  }
  for (const x of words(post.title)) if (x.length >= 4 && !GENERIC.has(x.toLowerCase()) && latin(x)) singles.push(x)
  const seen = new Set<string>()
  return [...phrases, ...singles].filter((t) => (seen.has(t.toLowerCase()) ? false : (seen.add(t.toLowerCase()), true))).slice(0, max)
}

/**
 * The products whose name fits a term, best first; a name that does not fit any term is left out. `score` is `searchScore` from
 * search-rank.ts, passed in so this file imports nothing and can be checked on its own.
 */
export function rankProductsForPost<T extends { title?: string | null }>(pool: T[], terms: string[], score: (title: string, q: string) => number, min = 40): T[] {
  return pool
    .map((p, i) => {
      // a product that fits a whole phrase ("Magnesium Glycinate") beats one that fits a single word ("Magnesium") however well
      const s = Math.max(0, ...terms.map((t, k) => { const x = score(p.title || "", t); return (x >= min && t.includes(" ") ? x + 50 : x) - k }))
      return { p, i, s }
    })
    .filter((x) => x.s >= min)
    .sort((a, b) => b.s - a.s || a.i - b.i)
    .map((x) => x.p)
}

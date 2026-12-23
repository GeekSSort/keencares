/**
 * Is a product ready for Google? The SEO plan's gate (docs/audit/seo/SEO-PLAN.md, D4 and G3): it has a brand, a clean name, a clean
 * description, and is not listed twice. Read-only and pure; used by Inventory's "Not ready for Google" filter and its CSV. The admin has
 * its own words for each gap (routes/stock/google-gaps.tsx).
 */
import { csvCell } from "./csv"
import { cleanDescription } from "./feed-text"

export const GOOGLE_GAPS = {
  twice: "Looks listed twice",
  brand: "No brand",
  name_long: "Name over 70 characters",
  name_untidy: "Name has extra spaces or a | in it",
  text_short: "Description under 100 characters",
  text_leftovers: "Description has writer's leftovers (keywords, \"Title ...\")",
} as const
export type GoogleGap = keyof typeof GOOGLE_GAPS

export type GoogleProduct = { id: string; handle: string; title: string; description?: string | null; brand?: string | null; barcode?: boolean }

/** The checkout's own helper product is kept out of search (the storefront's UTILITY_PRODUCT_HANDLES), so it is not counted. */
export const onGoogle = (p: { handle: string }) => p.handle !== "partial-payment"

const squash = (s?: string | null) => (s ?? "").replace(/\s+/g, " ").trim()
// "X 40ml | Bright Eyes" and "x  40ml" are the same product: only the part before a "|" counts, letters and digits only
const nameKey = (title: string) => title.split("|")[0].toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "")

/** product id -> the other product it seems to repeat: the same name, or an address that is another one's plus "-1" (what an import adds to a taken address). */
export function listedTwice(products: Pick<GoogleProduct, "id" | "handle" | "title">[]): Map<string, string> {
  const out = new Map<string, string>()
  const pair = (a: { id: string; title: string }, b: { id: string; title: string }) => {
    if (a.id === b.id) return
    if (!out.has(a.id)) out.set(a.id, b.title)
    if (!out.has(b.id)) out.set(b.id, a.title)
  }
  const byHandle = new Map(products.map((p) => [p.handle, p]))
  const byName = new Map<string, (typeof products)[number]>()
  for (const p of products) {
    const original = byHandle.get(p.handle.replace(/-\d$/, ""))
    if (original) pair(p, original)
    const key = nameKey(p.title)
    if (!key) continue
    const same = byName.get(key)
    if (same) pair(p, same)
    else byName.set(key, p)
  }
  return out
}

export function googleGaps(p: GoogleProduct, twice: boolean): GoogleGap[] {
  const text = cleanDescription(p.description)
  const gaps: [GoogleGap, boolean][] = [
    ["twice", twice],
    ["brand", !p.brand],
    ["name_long", squash(p.title).length > 70],
    ["name_untidy", /\s{2,}|\|/.test(p.title.trim())],
    ["text_short", text.length < 100],
    ["text_leftovers", text !== squash(p.description).replace(/^[\s·•:\-–]+/, "")],
  ]
  return gaps.filter(([, on]) => on).map(([k]) => k)
}

/** One line per product, the ones with most to fix first. A missing barcode is shown but does not count: many packs print none. */
export function googleCsv(products: GoogleProduct[], shopUrl: string): string {
  const twice = listedTwice(products)
  const rows = products
    .map((p) => ({ p, gaps: googleGaps(p, twice.has(p.id)) }))
    .sort((a, b) => b.gaps.length - a.gaps.length || a.p.title.localeCompare(b.p.title))
    .map(({ p, gaps }) => [squash(p.title), gaps.length ? "No" : "Yes", gaps.map((g) => GOOGLE_GAPS[g]).join("; "), squash(twice.get(p.id)), p.brand ?? "", p.barcode ? "Yes" : "No", squash(p.title).length, cleanDescription(p.description).length, `${shopUrl}/products/${p.handle}`])
  const head = ["Product", "Ready for Google", "What to fix", "Same as", "Brand", "Has a barcode", "Name length", "Description length", "Page"]
  return [head, ...rows].map((r) => r.map(csvCell).join(",")).join("\n") + "\n"
}

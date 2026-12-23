/**
 * Text and identifier rules for the product feed (Google Merchant Center, Meta). A copy of the storefront's `cleanSnippet` (lib/util/seo.ts)
 * and `gtinOf` (lib/util/gtin.ts): the backend never imports the storefront, so the two are kept in step by hand and by feed-text.unit.spec.ts,
 * which runs the same live examples the storefront's checks use.
 */

/** The owner's description without the writer's scaffolding some imported products carry ("Keywords Included: ...", "Title <name> | Keencares", ...). */
export const cleanDescription = (raw?: string | null) =>
  (raw ?? "")
    .split(/Keywords? Included:|Focus Keywords?\s*:|Many people search for:|Full SEO Package|Specifications?\s+Attribute\s+Details/i)[0]
    .replace(/^\s*Title\b.*?\|\s*Keen\s?cares\b\s*/i, "")
    .replace(/\b(Product (Title|Description|Details)|Short Description|Excerpt)\b\s*[:\-\u2013]?/gi, " ")
    .replace(/^[\s\u00b7\u2022:\-\u2013]+/, "")
    .replace(/\s+/g, " ")
    .trim()

/**
 * A genuine manufacturer barcode, or "". Google disapproves a product whose gtin has a wrong check digit, and the shop's own 12-digit labels
 * (prefix "2", reserved by GS1 for a shop's own use) are never a product's GTIN.
 */
export function validGtin(...candidates: Array<string | null | undefined>): string {
  for (const raw of candidates) {
    const d = (raw ?? "").replace(/[\s-]/g, "")
    if (!/^\d+$/.test(d) || ![8, 12, 13, 14].includes(d.length) || /^0+$/.test(d)) continue
    if (d.length !== 14 && d.startsWith("2")) continue
    const sum = [...d.slice(0, -1)].reverse().reduce((s, ch, i) => s + Number(ch) * (i % 2 === 0 ? 3 : 1), 0)
    if ((10 - (sum % 10)) % 10 === Number(d.slice(-1))) return d
  }
  return ""
}

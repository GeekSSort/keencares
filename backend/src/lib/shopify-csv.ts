/**
 * The pure half of the Shopify import: read the products_export CSV and decide, for each product, its web address,
 * SKU, price and category. No database in here, so it is checked by `__tests__/shopify-csv.unit.spec.ts`.
 */

export type Item = {
  handle: string; title: string; description: string; thumbnail: string | null; images: string[]
  category: string | null; sku: string | null; price: number; grams: number | null; backorder: boolean
  /** a real option (size, type...) kept from Shopify; null is the usual single "Pack: Default" product */
  option: { name: string; value: string } | null
  notes: string[]
}

/** The CSV as one object per row, keyed by the header. Handles quotes, doubled quotes, and line breaks inside a cell. */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = []
  let row: string[] = [], cell = "", quoted = false
  const s = text.replace(/^\uFEFF/, "")
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (quoted) {
      if (c !== '"') cell += c
      else if (s[i + 1] === '"') { cell += '"'; i++ } else quoted = false
    } else if (c === '"') quoted = true
    else if (c === ",") { row.push(cell); cell = "" }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++
      row.push(cell); cell = ""; rows.push(row); row = []
    } else cell += c
  }
  if (cell !== "" || row.length) rows.push([...row, cell])
  const [head, ...body] = rows.filter((r) => r.length > 1 || r[0] !== "")
  if (!head) return []
  return body.map((r) => Object.fromEntries(head.map((h, i) => [h.trim(), r[i] ?? ""])))
}

/** Removes tags until none are left: one pass can leave a tag made of the pieces around another. */
export function stripTags(html: string): string {
  let out = html
  for (let prev = ""; prev !== out; ) { prev = out; out = out.replace(/<[^<>]*>/g, "") }
  return out.replace(/[<>]/g, "")
}

export function htmlToText(html: string) {
  // entities are decoded after the tags are gone, &amp; last ("&amp;lt;" is the text "&lt;", not "<")
  return stripTags((html || "")
    .replace(/<\s*(br|\/p|\/li|\/h\d|\/div|\/ul|\/ol)\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "- "))
    .replace(/&nbsp;/g, " ").replace(/&quot;/g, '"').replace(/&#39;|&rsquo;/g, "'")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n")
    .trim()
}

/**
 * Which of the shop's categories a Shopify product belongs in: from Shopify's category path and tags first, then (only
 * when Shopify has none) a guess from the title. The order matters: the first rule that matches wins.
 */
export function categoryFor(path: string, tags: string, title: string): string | null {
  const p = path.toLowerCase(), t = tags.toLowerCase(), ti = title.toLowerCase()
  if (p.includes("condom") || ti.includes("condom") || t.includes("sexual") || p.includes("erotic")) return "Sexual Wellness"
  if (p.includes("medical")) return "Medical Devices"
  if (p.startsWith("baby")) return "Baby & Mom Care"
  if (t.includes("orthop") || p.includes("orthop") || p.includes("surgical")) return "Orthopedic & Surgical"
  if (t.includes("medical devices")) return "Medical Devices"
  if (p.includes("supplement")) return "Supplements"
  if (p.includes("medicine & drugs")) return "Health Care"
  if (p.includes("nutrition")) return "Nutrition"
  if (["skin care", "cosmetics", "hair care", "personal care", "bath & body"].some((k) => p.includes(k))) return "Beauty"
  if (p.startsWith("food") || p.includes("grocery")) return "Grocery"
  if (p.startsWith("health & beauty > health care")) return "Health Care"
  if (ti.includes("melatonin")) return "Supplements"
  if (["facial", "cream", "crème", "soap", "tonic", "minoxidil", "scrub"].some((k) => ti.includes(k))) return "Beauty"
  return null
}

/** A web address Medusa accepts: letters, digits and - _ . ~ only (one product had a "®" and failed the whole import). */
const safeHandle = (h: string) => h.replace(/[^A-Za-z0-9\-_.~]/g, "")

/** Shopify's export has one row per product plus extra rows that only carry more pictures; fold them into one item each. */
export function fromShopify(records: Record<string, string>[]): Item[] {
  const pictures = new Map<string, [number, string][]>()
  for (const r of records) {
    if (r["Image Src"]) pictures.set(r.Handle, [...(pictures.get(r.Handle) || []), [Number(r["Image Position"]) || 1, r["Image Src"].split("?")[0]]])
  }
  const skuCount = new Map<string, number>()
  const skuOf = (r: Record<string, string>) => r["Variant SKU"].replace(/^'/, "").trim()
  const main = records.filter((r) => r.Title?.trim())
  for (const r of main) if (skuOf(r)) skuCount.set(skuOf(r), (skuCount.get(skuOf(r)) || 0) + 1)

  return main.map((r) => {
    const notes: string[] = []
    const title = r.Title.trim()
    const images = (pictures.get(r.Handle) || []).sort((a, b) => a[0] - b[0]).map((x) => x[1])
    const handle = safeHandle(r.Handle)
    if (handle !== r.Handle) notes.push(`web address changed from ${r.Handle}`)
    let sku: string | null = skuOf(r) || null
    if (sku && (skuCount.get(sku) || 0) > 1) { notes.push(`SKU ${sku} is used by more than one product, so it was left blank`); sku = null }
    const price = parseFloat(r["Variant Price"]) || 0
    if (price <= 0) notes.push("no price")
    if (!images.length) notes.push("no picture")
    const category = categoryFor(r["Product Category"] || "", r.Tags || "", title)
    if (!category) notes.push("no category")
    const grams = parseInt(r["Variant Grams"], 10)
    return {
      handle, title, description: htmlToText(r["Body (HTML)"]), thumbnail: images[0] || null, images, category, sku, price,
      grams: grams > 0 ? grams : null, backorder: r["Variant Inventory Policy"] === "continue",
      option: r["Option1 Name"] && r["Option1 Name"] !== "Title" ? { name: r["Option1 Name"], value: r["Option1 Value"] } : null,
      notes,
    }
  })
}

/** Titles used by more than one product: usually the same product listed twice, so worth a look before importing. */
export function duplicateTitles(items: Item[]) {
  const by = new Map<string, Item[]>()
  for (const i of items) by.set(i.title.toLowerCase(), [...(by.get(i.title.toLowerCase()) || []), i])
  return [...by.values()].filter((v) => v.length > 1).map((v) => ({ title: v[0].title, products: v.map((i) => ({ handle: i.handle, price: i.price })) }))
}

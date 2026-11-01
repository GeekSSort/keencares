import { tidyDescription } from "./description-tidy"

/**
 * The text side of a new product: the description the shop shows, and the product's own sections kept in `metadata`
 * (benefits, how to use, ingredients, warnings, questions, origin, importer, quantity, batch, expiry, MRP). Pure.
 * A pasted description is organised by `tidyDescription`: its "Key benefits", "How to use", "Warnings" and question-and-answer
 * parts move into their own fields. Anything the person typed into a field themselves wins over what is found in the text.
 */
export type Details = {
  highlights?: string | null
  how?: string | null
  ingredients?: string | null
  warnings?: string | null
  who?: string | null
  origin?: string | null
  importer?: string | null
  net_qty?: string | null
  batch?: string | null
}

export type ProductContent = {
  description: string | undefined
  metadata: Record<string, unknown> | undefined
  /** what was found in the description and moved, for the message shown after saving */
  organised: string[]
}

const clean = (s?: string | null) => (s ?? "").trim()

export function productContent(i: { price: number; mrp?: number | null; description?: string | null; details?: Details | null; expiry?: string | null }): ProductContent {
  const d = i.details || {}
  const typed = { highlights: clean(d.highlights), how: clean(d.how), ingredients: clean(d.ingredients), warnings: clean(d.warnings), who: clean(d.who) }
  const t = clean(i.description) ? tidyDescription(clean(i.description), typed) : null
  const meta: Record<string, unknown> = {}
  const put = (key: string, v: string | undefined | null) => { if (clean(v)) meta[key] = clean(v) }

  put("kc_expiry", i.expiry)
  if (i.mrp != null && i.mrp > i.price) meta.kc_mrp = i.mrp
  put("kc_origin", d.origin)
  put("kc_importer", d.importer)
  put("kc_net_qty", d.net_qty)
  put("kc_batch", d.batch)
  put("kc_highlights", typed.highlights || t?.highlights.join("\n"))
  put("kc_how_to_use", typed.how || t?.how)
  put("kc_ingredients", typed.ingredients || t?.ingredients)
  put("kc_warnings", typed.warnings || t?.warnings)
  put("kc_who", typed.who || t?.who)
  if (t?.faq.length) meta.kc_faq = t.faq.slice(0, 10)

  const organised: string[] = []
  if (t) {
    if (t.highlights.length && !typed.highlights) organised.push(`${t.highlights.length} benefit${t.highlights.length === 1 ? "" : "s"}`)
    if (t.how && !typed.how) organised.push("how to use")
    if (t.ingredients && !typed.ingredients) organised.push("ingredients")
    if (t.warnings && !typed.warnings) organised.push("warnings")
    if (t.who && !typed.who) organised.push("who can use")
    if (t.faq.length) organised.push(`${t.faq.length} question${t.faq.length === 1 ? "" : "s"}`)
  }
  return { description: t?.description || undefined, metadata: Object.keys(meta).length ? meta : undefined, organised }
}

/** The keys of `metadata` the product form owns: it writes them when filled and removes them when emptied. */
const FORM_KEYS: [keyof Details, string][] = [["origin", "kc_origin"], ["importer", "kc_importer"], ["net_qty", "kc_net_qty"], ["batch", "kc_batch"], ["highlights", "kc_highlights"], ["how", "kc_how_to_use"], ["ingredients", "kc_ingredients"], ["warnings", "kc_warnings"], ["who", "kc_who"]]

/** What the edit form shows from a product's metadata: the inverse of `editedContent`. */
export function detailsOf(metadata: Record<string, unknown> | null | undefined): Required<Details> {
  const m = metadata || {}
  return Object.fromEntries(FORM_KEYS.map(([d, k]) => [d, typeof m[k] === "string" ? (m[k] as string) : ""])) as Required<Details>
}

/**
 * The text side of an edited product. The form shows every field, so what it holds is what is kept: an emptied box removes
 * its key (sent as an empty string, which is how Medusa's metadata merge deletes one), and keys the form does not show (expiry, how long a pack lasts, videos, the owner's questions...) stay as they are.
 * A description pasted in is organised like a new product's: it only fills a section that is still empty, and questions found in
 * it are added only when the product has none of its own. Pure.
 */
export function editedContent(existing: Record<string, unknown> | null | undefined, i: { mrp?: number | null; description?: string | null; details?: Details | null }): ProductContent {
  const meta: Record<string, unknown> = { ...(existing || {}) }
  const d = i.details || {}
  const typed = { highlights: clean(d.highlights), how: clean(d.how), ingredients: clean(d.ingredients), warnings: clean(d.warnings), who: clean(d.who) }
  const t = clean(i.description) ? tidyDescription(clean(i.description), typed) : null
  const found: Record<string, string> = { highlights: t?.highlights.join("\n") ?? "", how: t?.how ?? "", ingredients: t?.ingredients ?? "", warnings: t?.warnings ?? "", who: t?.who ?? "" }
  for (const [field, key] of FORM_KEYS) {
    const v = clean(d[field]) || clean(found[field])
    if (v) meta[key] = v
    else if (key in meta) meta[key] = "" // Medusa merges metadata and removes a key set to an empty string
  }
  if (i.mrp != null && i.mrp > 0) meta.kc_mrp = i.mrp
  else if ("kc_mrp" in meta) meta.kc_mrp = ""
  if (t?.faq.length && !(Array.isArray(meta.kc_faq) && meta.kc_faq.length)) meta.kc_faq = t.faq.slice(0, 10)

  const organised: string[] = []
  if (t) {
    if (t.highlights.length && !typed.highlights) organised.push(`${t.highlights.length} benefit${t.highlights.length === 1 ? "" : "s"}`)
    if (t.how && !typed.how) organised.push("how to use")
    if (t.ingredients && !typed.ingredients) organised.push("ingredients")
    if (t.warnings && !typed.warnings) organised.push("warnings")
    if (t.who && !typed.who) organised.push("who can use")
  }
  return { description: t ? t.description : "", metadata: meta, organised }
}

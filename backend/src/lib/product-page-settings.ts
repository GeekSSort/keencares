import { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"

/**
 * The shared blocks of the product page that the owner can reword, kept in store.metadata.kc_product_page (admin: Settings > Store >
 * "Product page"). Every text is a pair, English and Bangla. **An empty text means "use the shop's standard wording"**: the storefront has
 * that wording built in, so nothing here has to be filled in and a shop that never opens this screen looks exactly as before.
 *   strip    the deep-green line above the product page: up to 3 promises, in order (original, cash on delivery, Dhaka delivery). `{dhaka}` in a
 *            text becomes the Dhaka arrival dates.
 *   compare  "Why buy it from KeenCares": a title and up to 6 rows (question, KeenCares, other sellers). Any complete row replaces the whole
 *            standard table. `{request_days}` and `{return_days}` become the shop's return days.
 *   help     the "Need help choosing?" block at the end: title and text. `{hours}` becomes the opening hours.
 *   packs    the "Choose a pack" picker: on/off and which counts it offers (1 to 10, up to 5 of them).
 * Each block also has an `on` switch (on unless the owner turns it off).
 */
export type Pair = { en: string; bn: string }
export type CompareRow = { q: Pair; us: Pair; them: Pair }
export type ProductPageSettings = {
  strip: { on: boolean; lines: Pair[] }
  compare: { on: boolean; title: Pair; rows: CompareRow[] }
  help: { on: boolean; title: Pair; text: Pair }
  packs: { on: boolean; options: number[] }
}

export const MAX_STRIP = 3
export const MAX_ROWS = 6
export const MAX_PACKS = 5
const TEXT_MAX = 200
export const DEFAULT_PACKS = [1, 2, 3]

const text = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, TEXT_MAX) : "")
const pair = (v: unknown): Pair => {
  const r = v && typeof v === "object" ? (v as Record<string, unknown>) : {}
  return { en: text(r.en), bn: text(r.bn) }
}
const filled = (p: Pair) => !!(p.en || p.bn)
const on = (v: unknown) => !(v && typeof v === "object" && (v as Record<string, unknown>).on === false)

export const DEFAULT_PRODUCT_PAGE: ProductPageSettings = {
  strip: { on: true, lines: [pair(null), pair(null), pair(null)] },
  compare: { on: true, title: pair(null), rows: [] },
  help: { on: true, title: pair(null), text: pair(null) },
  packs: { on: true, options: DEFAULT_PACKS },
}

/** Whatever is stored (nothing, an old shape, wrong types) becomes a complete, valid setting. Only an explicit `on: false` turns a block off. */
export function normalizeProductPage(raw: unknown): ProductPageSettings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, any>) : {}
  const lines = (Array.isArray(r.strip?.lines) ? r.strip.lines : []).slice(0, MAX_STRIP).map(pair)
  while (lines.length < MAX_STRIP) lines.push(pair(null))
  // a row counts only when all three of its texts have something in them; the rest are dropped
  const rows: CompareRow[] = (Array.isArray(r.compare?.rows) ? r.compare.rows : [])
    .map((x: any) => ({ q: pair(x?.q), us: pair(x?.us), them: pair(x?.them) }))
    .filter((x: CompareRow) => filled(x.q) && filled(x.us) && filled(x.them))
    .slice(0, MAX_ROWS)
  const counts: number[] = (Array.isArray(r.packs?.options) ? r.packs.options : [])
    .map((n: unknown) => Number(n))
    .filter((n: number) => Number.isInteger(n) && n >= 1 && n <= 10)
  const options = [...new Set(counts)].sort((a, b) => a - b).slice(0, MAX_PACKS)
  return {
    strip: { on: on(r.strip), lines },
    compare: { on: on(r.compare), title: pair(r.compare?.title), rows },
    help: { on: on(r.help), title: pair(r.help?.title), text: pair(r.help?.text) },
    packs: { on: on(r.packs), options: options.length ? options : DEFAULT_PACKS },
  }
}

export async function getProductPage(container: MedusaContainer): Promise<ProductPageSettings> {
  const [store] = await container.resolve(Modules.STORE).listStores({}, { take: 1, select: ["id", "metadata"] })
  return normalizeProductPage(store?.metadata?.kc_product_page)
}

export async function saveProductPage(container: MedusaContainer, input: Partial<ProductPageSettings>): Promise<ProductPageSettings> {
  const stores = container.resolve(Modules.STORE)
  const [store] = await stores.listStores({}, { take: 1, select: ["id", "metadata"] })
  if (!store) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The store is not set up yet")
  const next = normalizeProductPage({ ...normalizeProductPage(store.metadata?.kc_product_page), ...input })
  await stores.updateStores(store.id, { metadata: { ...(store.metadata || {}), kc_product_page: next } })
  return next
}

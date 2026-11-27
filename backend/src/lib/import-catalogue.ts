import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules, ProductStatus } from "@medusajs/framework/utils"
import { createProductsWorkflow } from "@medusajs/medusa/core-flows"
import { storeDefaults } from "./quick-product"
import { duplicateTitles, fromShopify, Item, parseCsv } from "./shopify-csv"

/**
 * Bringing a Shopify "products_export" CSV into the shop from admin Import products: read it, show the owner what is
 * about to happen (with the things worth a look called out), then create the products while the page shows progress.
 * Medusa's own Import screen has no progress and swallows its errors, which is why this exists.
 */

// ---------------------------------------------------------------------------------------------------------------
// preview + import. One server, so what is waiting and what is running are kept in memory (like the rate limits).

export type Job = {
  id: string; file: string; status: "running" | "done"; total: number; done: number
  failed: { title: string; error: string }[]; started_at: number; finished_at: number | null
  /** the last few products added, newest first, for the page's live list */
  recent: { title: string; image: string | null; category: string | null }[]
}
let staged: { id: string; file: string; items: Item[]; existing: Set<string> } | null = null
let job: Job | null = null
export const currentJob = () => job

export async function preview(container: MedusaContainer, file: string, text: string) {
  const items = fromShopify(parseCsv(text))
  if (!items.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "No products found. Is this the Shopify products export (products_export_1.csv)?")
  const products = container.resolve(Modules.PRODUCT)
  const have = await products.listProducts({ handle: items.map((i) => i.handle) }, { select: ["handle"], take: items.length + 1 })
  const existing = new Set(have.map((p) => p.handle))
  // a SKU another product in the shop already has would fail that product at import: leave it blank instead, and say so
  const skus = items.filter((i) => i.sku && !existing.has(i.handle)).map((i) => i.sku!)
  const taken = skus.length ? new Set((await products.listProductVariants({ sku: skus }, { select: ["sku"], take: skus.length + 1 })).map((v) => v.sku)) : new Set()
  for (const i of items) if (i.sku && !existing.has(i.handle) && taken.has(i.sku)) { i.notes.push(`SKU ${i.sku} is already used by another product in the shop, so it was left blank`); i.sku = null }
  const known = await categoryIds(container)
  for (const i of items) if (i.category && !known.has(i.category)) { i.notes.push(`category "${i.category}" does not exist in the shop`); i.category = null }

  staged = { id: Math.random().toString(36).slice(2, 10), file, items, existing }
  const count = (f: (i: Item) => boolean) => items.filter(f)
  const names = (list: Item[]) => list.map((i) => i.title)
  const checks = [
    { key: "dup", level: "warn", title: "Same title used twice (probably the same product listed twice)", items: duplicateTitles(items).map((d) => `${d.title}: ${d.products.map((p) => `৳${p.price}`).join(" and ")}`) },
    { key: "have", level: "info", title: "Already in the shop (skipped, not changed)", items: names(count((i) => existing.has(i.handle))) },
    { key: "price", level: "warn", title: "No price", items: names(count((i) => i.price <= 0)) },
    { key: "cat", level: "warn", title: "No category (add it later on Products)", items: names(count((i) => !i.category)) },
    { key: "pic", level: "info", title: "No picture", items: names(count((i) => !i.images.length)) },
    { key: "fix", level: "info", title: "Changed to fit (web address or SKU)", items: count((i) => i.notes.some((n) => n.startsWith("web address") || n.startsWith("SKU"))).map((i) => `${i.title}: ${i.notes.filter((n) => n.startsWith("web address") || n.startsWith("SKU")).join("; ")}`) },
  ].filter((c) => c.items.length)
  const perCategory = new Map<string, number>()
  for (const i of items) perCategory.set(i.category || "No category", (perCategory.get(i.category || "No category") || 0) + 1)
  return {
    id: staged.id, file, total: items.length, to_create: items.filter((i) => !existing.has(i.handle)).length, existing: existing.size,
    categories: [...perCategory].map(([name, n]) => ({ name, count: n })).sort((a, b) => b.count - a.count),
    checks,
    rows: items.map((i) => ({ handle: i.handle, title: i.title, category: i.category, price: i.price, image: i.thumbnail, skip: existing.has(i.handle), notes: i.notes })),
  }
}

async function categoryIds(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "product_category", fields: ["id", "name"], pagination: { take: 500 } })
  return new Map((data as any[]).map((c) => [c.name as string, c.id as string]))
}

/** Starts creating the previewed products in the background and returns at once; the page polls `currentJob()`. */
export async function startImport(container: MedusaContainer, id: string) {
  if (!staged || staged.id !== id) throw new MedusaError(MedusaError.Types.NOT_FOUND, "That preview is gone (the server restarted or a newer file was chosen). Choose the file again.")
  if (job?.status === "running") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "An import is already running")
  const todo = staged.items.filter((i) => !staged!.existing.has(i.handle))
  const [defaults, cats] = await Promise.all([storeDefaults(container), categoryIds(container)])
  const mine: Job = { id, file: staged.file, status: "running", total: todo.length, done: 0, failed: [], started_at: Date.now(), finished_at: null, recent: [] }
  const added = (items: Item[]) => {
    mine.done += items.length
    mine.recent = [...items.reverse().map((i) => ({ title: i.title, image: i.thumbnail, category: i.category })), ...mine.recent].slice(0, 8)
  }
  job = mine

  const input = (i: Item) => {
    const opt = i.option || { name: "Pack", value: "Default" }
    return {
      title: i.title, handle: i.handle, description: i.description || undefined,
      // a product with no price (or ৳0) goes in as a DRAFT: published, it could be ordered for free
      status: i.price > 0 ? ProductStatus.PUBLISHED : ProductStatus.DRAFT,
      shipping_profile_id: defaults.profile, sales_channels: [{ id: defaults.channel }],
      category_ids: i.category && cats.get(i.category) ? [cats.get(i.category)!] : [],
      thumbnail: i.thumbnail || undefined, images: i.images.map((url) => ({ url })),
      options: [{ title: opt.name, values: [opt.value] }],
      variants: [{
        title: i.option ? opt.value : i.title, sku: i.sku || undefined, options: { [opt.name]: opt.value }, weight: i.grams || undefined,
        allow_backorder: i.backorder, manage_inventory: false, // sold without limit until the shelf is counted on Inventory
        prices: [{ currency_code: "bdt", amount: i.price }],
      }],
    }
  }
  const create = (batch: Item[]) => createProductsWorkflow(container).run({ input: { products: batch.map(input) as any } })

  void (async () => {
    // 10 at a time so the page's bar moves in small steps instead of three big jumps
    for (let n = 0; n < todo.length; n += 10) {
      const batch = todo.slice(n, n + 10)
      try {
        await create(batch)
        added([...batch])
      } catch {
        // one bad product must not sink its neighbours: retry them one at a time and name the ones that fail
        for (const one of batch) {
          try { await create([one]); added([one]) } catch (e: any) { mine.failed.push({ title: one.title, error: String(e?.message || e).slice(0, 200) }) }
        }
      }
    }
  })().catch((e) => mine.failed.push({ title: "(import stopped)", error: String(e?.message || e).slice(0, 200) }))
    .finally(() => { mine.status = "done"; mine.finished_at = Date.now() })
  return mine
}

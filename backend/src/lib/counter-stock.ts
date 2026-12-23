import { bumpCatalogVersion } from "./catalog-cache"
import { MedusaContainer } from "@medusajs/framework/types"
import { graphAll } from "./read-all"
import { ContainerRegistrationKeys, MedusaError, Modules, QueryContext } from "@medusajs/framework/utils"
import { updateProductVariantsWorkflow } from "@medusajs/medusa/core-flows"
import { regionFor } from "./bundles"
import { refreshSalesFor, regularPrices, saleListIds } from "./sales"
import { batchesLeft, validExpiry } from "./expiry"
import { batchesSince, purchaseBatches } from "./batches"
import { pricedVariants } from "./counter-catalogue"
import { LOW_STOCK, StockStatus, costOf } from "./counter-rules"
import { pageDetails } from "./page-checklist"
import { googleGaps, listedTwice, onGoogle, type GoogleGap } from "./google-ready"
import { withKeyLock } from "./key-lock"
import { websiteShows } from "./website"
import { byEngine, engineSearch } from "./search-engine"

export async function listStock(container: MedusaContainer, opts: { q?: string; status?: string; category?: string; missing?: string; website?: string; offset?: number; limit?: number }) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  // ponytail: loads every variant and filters in memory, because status depends on stock levels; every variant, not the first 5,000
  const { data } = await graphAll(query, {
    entity: "variant",
    fields: [
      "id", "title", "sku", "barcode", "manage_inventory", "allow_backorder", "metadata", "product.metadata", "product.description", "product.id", "product.title", "product.handle", "product.collection.title", "product.thumbnail", "product.status", "product.categories.id", "product.sales_channels.id",
      "inventory_items.inventory.location_levels.stocked_quantity", "inventory_items.inventory.location_levels.reserved_quantity",
    ],
  })
  const shows = await websiteShows(container)
  // "Not ready for Google": worked out only when that filter is on, for the products the website shows
  const google = opts.missing === "google" ? googleWork((data as any[]).map((v) => v.product).filter((p) => p?.status === "published" && shows(p) && onGoogle(p))) : null
  const rows = (data as any[]).filter((v) => v.product?.status === "published").map((v) => {
    const levels = ((v.inventory_items || []) as any[]).flatMap((ii) => ii.inventory?.location_levels || [])
    const stocked = levels.reduce((s: number, l: any) => s + Number(l.stocked_quantity || 0), 0)
    const reserved = levels.reduce((s: number, l: any) => s + Number(l.reserved_quantity || 0), 0)
    const available = stocked - reserved
    const tracked = !!v.manage_inventory
    const status: StockStatus = !tracked ? "uncounted" : available <= 0 ? "out" : available <= LOW_STOCK ? "low" : "in"
    return {
      variant_id: v.id as string, product_id: v.product.id as string, title: v.product.title as string,
      variant_title: ["Default variant", "Default", v.product.title].includes(v.title) ? null : (v.title as string),
      sku: v.sku as string | null, barcode: v.barcode as string | null, thumbnail: (v.product.thumbnail || null) as string | null,
      // false = hidden from the website; Inventory and the till still have it (see lib/website.ts)
      on_website: shows(v.product),
      status, stocked: tracked ? stocked : null, reserved: tracked ? reserved : 0, available: tracked ? available : null,
      cost: costOf(v),
      expiry: validExpiry(v.product?.metadata?.kc_expiry) ? (v.product.metadata.kc_expiry as string) : null,
      expiry_at: v.product?.metadata?.kc_expiry_at as string | undefined,
      // how many of the product page's details are filled in (see lib/page-checklist.ts)
      page_done: pageDetails(v.product?.metadata, v.product?.description).done, page_total: pageDetails(v.product?.metadata, v.product?.description).total,
      categories: ((v.product?.categories || []) as any[]).map((c) => c.id as string),
      google: google?.gaps.get(v.product.id) ?? [],
    }
  }).sort((a, b) => a.title.localeCompare(b.title))

  const word = (opts.q || "").trim().toLowerCase()
  const lacks = { cost: (r: (typeof rows)[number]) => r.cost === null, barcode: (r: (typeof rows)[number]) => !r.barcode, expiry: (r: (typeof rows)[number]) => !r.expiry, page: (r: (typeof rows)[number]) => r.page_done < r.page_total, google: (r: (typeof rows)[number]) => r.google.length > 0 }[opts.missing || ""]
  // Elasticsearch (when the shop runs it) also finds a misspelt name; its best matches come first, the plain matches stay
  const hits = word ? await engineSearch(word, 200) : null
  const engine = new Set(hits || [])
  const matched = rows.filter((r) => (!word || engine.has(r.product_id) || [r.title, r.sku, r.barcode].some((t) => t?.toLowerCase().includes(word))) && (!opts.category || r.categories.includes(opts.category)) && (!lacks || lacks(r)) && (opts.website === "hidden" ? !r.on_website : opts.website !== "shown" || r.on_website))
  const found = byEngine(matched, hits, (r) => r.product_id)
  const counts = { all: found.length, in: 0, low: 0, out: 0, uncounted: 0 }
  for (const r of found) counts[r.status]++
  const shown = ["in", "low", "out", "uncounted"].includes(opts.status || "") ? found.filter((r) => r.status === opts.status) : found
  const take = Math.min(opts.limit || 50, 200)
  const skip = opts.offset || 0
  // the price the customer pays, worked out only for the rows on this page
  const page = shown.slice(skip, skip + take)
  const prices = new Map((page.length ? await pricedVariants(container, { id: page.map((r) => r.variant_id) }, take) : []).map((v) => [v.variant_id, v]))
  // which expiry dates are still on the shelf: the dated deliveries, oldest sold first
  const batches = page.length ? await purchaseBatches(container) : new Map()
  return {
    items: page.map(({ expiry_at, categories, ...r }) => ({
      ...r, price: prices.get(r.variant_id)?.price ?? null, was: prices.get(r.variant_id)?.was ?? null,
      batches: r.stocked === null ? [] : batchesLeft(r.stocked, batchesSince(batches.get(r.variant_id), expiry_at), r.expiry),
    })),
    count: shown.length, counts, offset: skip, limit: take,
    ...(google ? { google: { ready: google.ready, total: google.gaps.size } } : {}),
  }
}

/** What each product still lacks for Google (product id -> gaps, empty when it is ready), and how many are ready. */
function googleWork(list: any[]) {
  const products = [...new Map(list.map((p) => [p.id as string, p])).values()]
  const twice = listedTwice(products)
  const gaps = new Map<string, GoogleGap[]>(products.map((p) => [p.id, googleGaps({ ...p, brand: p.collection?.title }, twice.has(p.id))]))
  return { gaps, ready: [...gaps.values()].filter((g) => !g.length).length }
}

/** Saves the buying price of one unit; null clears it. Profit on the dashboard is worked out from this. */
export async function setCost(container: MedusaContainer, variantId: string, cost: number | null) {
  const products = container.resolve(Modules.PRODUCT)
  const [variant] = await products.listProductVariants({ id: variantId }, { take: 1, select: ["id", "metadata"] })
  if (!variant) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found")
  await products.updateProductVariants(variantId, { metadata: { ...(variant.metadata || {}), kc_cost: cost } })
}

/**
 * What happens to the old (crossed-out) price when the selling price under it changes. `original` is the old price now, `kept` what it was
 * before an earlier change lifted it. `base`: the old price to write (null = leave it). `keep`: what to remember (undefined = no change).
 */
export function oldPriceAfter(amount: number, original: number, kept: number | null): { base: number | null; keep?: number | null } {
  if (amount > original) return { base: amount, keep: kept ?? (original || null) }
  if (kept && kept < original && amount <= kept) return { base: kept, keep: null }
  return { base: null }
}

/**
 * Sets what the customer pays for a product, on the website and at the till alike. Most products carry a regular
 * price and a lower sale price from a price list; the sale price is the one customers pay, so that is the one
 * changed. The regular ("was") price is lifted when it would otherwise end up below the new price.
 */
export async function setPrice(container: MedusaContainer, variantId: string, amount: number) {
  const region = await regionFor(container)
  if (!region) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No region is set up")
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "variant",
    fields: ["id", "calculated_price.*"],
    filters: { id: variantId },
    context: { calculated_price: QueryContext({ region_id: region.id, currency_code: region.currency_code }) },
  })
  const cp = (data[0] as any)?.calculated_price
  if (!data[0]) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found")
  const currency_code = region.currency_code
  const base = (id: string | undefined, value: number) =>
    updateProductVariantsWorkflow(container).run({ input: { product_variants: [{ id: variantId, prices: [{ ...(id ? { id } : {}), amount: value, currency_code }] }] } as any })

  let sale = cp?.calculated_price?.price_list_id ? cp.calculated_price : null
  // An automatic sale (lib/sales.ts) is not the product's own price: change the regular price under it, then work
  // the sale out again from the new price, so the shelf shows the new price less the sale.
  const autoSale = !!sale && (await saleListIds(container)).has(sale.price_list_id)
  if (autoSale) {
    const regular = (await regularPrices(container, [variantId])).get(variantId)
    sale = regular?.price_list_id ? regular : null
  }
  if (!sale) await base(autoSale ? cp?.original_price?.id : cp?.calculated_price?.id || cp?.original_price?.id, amount)
  else {
    await container.resolve(Modules.PRICING).updatePriceListPrices([{ price_list_id: sale.price_list_id, prices: [{ id: sale.id, amount, currency_code }] }] as any)
    // A price above the old price has to lift the old price with it. What it was is kept, and comes back when the price comes down again:
    // without that, one typing slip (7900 for 790, then corrected) left a false "was ৳7,900" behind.
    const products = container.resolve(Modules.PRODUCT)
    const [variant] = await products.listProductVariants({ id: variantId }, { take: 1, select: ["id", "metadata"] })
    const step = oldPriceAfter(amount, Number(cp.original_amount ?? 0), Number(variant?.metadata?.kc_old_base) || null)
    if (step.base !== null) await base(cp.original_price?.id, step.base)
    if (step.keep !== undefined) await products.updateProductVariants(variantId, { metadata: { ...(variant?.metadata || {}), kc_old_base: step.keep } })
  }
  if (autoSale) await refreshSalesFor(container, variantId)
  await bumpCatalogVersion("setPrice") // the fast catalogue's price
}

/**
 * Sets the old price: the higher, crossed-out price the website shows beside the selling price ("was ৳295").
 * Only products that already have one can be changed here; it must stay above the selling price.
 */
export async function setOldPrice(container: MedusaContainer, variantId: string, amount: number) {
  const region = await regionFor(container)
  if (!region) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No region is set up")
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "variant",
    fields: ["id", "calculated_price.*"],
    filters: { id: variantId },
    context: { calculated_price: QueryContext({ region_id: region.id, currency_code: region.currency_code }) },
  })
  const cp = (data[0] as any)?.calculated_price
  if (!cp?.calculated_price?.price_list_id || !cp.original_price?.id) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This product has no old price to change")
  // during an automatic sale a product with no sale price of its own shows its regular price crossed out: that is the selling price, not an old price
  if ((await saleListIds(container)).has(cp.calculated_price.price_list_id) && !(await regularPrices(container, [variantId])).get(variantId)?.price_list_id)
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This product is in an automatic sale and has no old price of its own; change its selling price instead")
  if (amount <= Number(cp.calculated_amount)) throw new MedusaError(MedusaError.Types.INVALID_DATA, `The old price must be higher than the selling price (৳${Number(cp.calculated_amount)})`)
  await updateProductVariantsWorkflow(container).run({ input: { product_variants: [{ id: variantId, prices: [{ id: cp.original_price.id, amount, currency_code: region.currency_code }] }] } as any })
  // the owner chose this old price, so an earlier one kept by setPrice no longer applies
  const variants = container.resolve(Modules.PRODUCT)
  const [kept] = await variants.listProductVariants({ id: variantId }, { take: 1, select: ["id", "metadata"] })
  if (kept?.metadata?.kc_old_base) await variants.updateProductVariants(variantId, { metadata: { ...kept.metadata, kc_old_base: null } })
  await bumpCatalogVersion("setOldPrice")
}

/** Saves the expiry month printed on the pack ("YYYY-MM"); null clears it. The dashboard warns when it is near. */
export async function setExpiry(container: MedusaContainer, productId: string, expiry: string | null, stamp = true) {
  if (expiry !== null && !validExpiry(expiry)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Choose the month and year printed on the pack")
  const products = container.resolve(Modules.PRODUCT)
  const [product] = await products.listProducts({ id: productId }, { take: 1, select: ["id", "metadata"] })
  if (!product) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found")
  // Typed by hand (stamp): "what is on the shelf now expires then", so deliveries from before this moment no longer
  // count as separate batches (lib/batches.ts). A delivery sets it without the stamp, as its own batch carries the date.
  await products.updateProducts(productId, { metadata: { ...(product.metadata || {}), kc_expiry: expiry, ...(stamp ? { kc_expiry_at: new Date().toISOString() } : {}) } })
}

/** Saves the barcode printed on the pack to a product, so the next scan finds it. A barcode belongs to one product only. */
export async function linkBarcode(container: MedusaContainer, variantId: string, barcode: string) {
  const code = barcode.trim()
  const products = container.resolve(Modules.PRODUCT)
  const [taken] = await products.listProductVariants({ barcode: code }, { take: 1, select: ["id"] })
  if (taken && taken.id !== variantId) throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, "Another product already uses this barcode")
  await products.updateProductVariants(variantId, { barcode: code })
}

/**
 * Records how many units of a product are on the shelf, and switches stock tracking on for it if it was off.
 * From then on every sale, online or at the counter, lowers this number and the product stops selling at zero.
 * The count is everything physically in the shop, including items already promised to unshipped online orders.
 * This is an absolute count (a stock count by hand). To add or take away pieces use `changeStock`: an absolute number worked out from an
 * earlier read overwrites a sale that happened in between.
 */
export function setStock(container: MedusaContainer, variantId: string, quantity: number) {
  return withKeyLock(`stock:${variantId}`, async () => {
    await setStockNow(container, variantId, quantity)
    await bumpCatalogVersion("setStock") // the fast catalogue's in-stock flag
  })
}

/** What a stock change needs to know about a variant: its inventory item (made when there is none), the shop's location and the level, if any. */
async function stockTarget(container: MedusaContainer, variantId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "variant", fields: ["id", "sku", "product.title", "inventory_items.inventory_item_id"], filters: { id: variantId } })
  const variant = data[0] as any
  if (!variant) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found")
  const [location] = await container.resolve(Modules.STOCK_LOCATION).listStockLocations({}, { take: 1 })
  if (!location) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No stock location is set up. Run the store setup first.")
  const inventory = container.resolve(Modules.INVENTORY)

  let itemId: string | undefined = variant.inventory_items?.[0]?.inventory_item_id
  if (!itemId) {
    const item = await inventory.createInventoryItems({ sku: variant.sku || undefined, title: variant.product?.title })
    itemId = item.id
    await container.resolve(ContainerRegistrationKeys.LINK).create({
      [Modules.PRODUCT]: { variant_id: variantId },
      [Modules.INVENTORY]: { inventory_item_id: itemId },
    })
  }
  const [level] = await inventory.listInventoryLevels({ inventory_item_id: itemId, location_id: location.id }, { take: 1 })
  return { inventory, itemId: itemId as string, locationId: location.id as string, level }
}

async function setStockNow(container: MedusaContainer, variantId: string, quantity: number) {
  const { inventory, itemId, locationId, level } = await stockTarget(container, variantId)
  if (level) await inventory.updateInventoryLevels([{ inventory_item_id: itemId, location_id: locationId, stocked_quantity: quantity }])
  else await inventory.createInventoryLevels([{ inventory_item_id: itemId, location_id: locationId, stocked_quantity: quantity }])
  await container.resolve(Modules.PRODUCT).updateProductVariants(variantId, { manage_inventory: true, allow_backorder: false })
}

/**
 * Adds (or, negative, takes away) pieces on the shelf. One change at a time per product (`withKeyLock`), and the change is applied to what the
 * shelf holds NOW (Medusa's `adjustInventory`), not to a number worked out earlier. The callers used to read the shelf, add the delivery in
 * memory and write the total back, seconds later: a sale made in between was overwritten and the shop oversold; two lines of one purchase for
 * the same product lost the first line. A product that was never counted becomes counted at `max(0, delta)`. `floorAtZero` never goes below
 * zero. Returns the count before and after.
 * (Medusa's own adjust reads the level and writes it back in two steps inside the inventory module, so a sale landing in those milliseconds can
 * still be lost; that window is a few milliseconds, not the seconds between a form being opened and saved.)
 */
export function changeStock(container: MedusaContainer, variantId: string, delta: number, opts: { floorAtZero?: boolean } = {}) {
  return withKeyLock(`stock:${variantId}`, async () => {
    const { inventory, itemId, locationId, level } = await stockTarget(container, variantId)
    if (!level) {
      await setStockNow(container, variantId, Math.max(0, delta))
      await bumpCatalogVersion("changeStock")
      return { before: null as number | null, after: Math.max(0, delta) }
    }
    const before = Number(level.stocked_quantity)
    const adjustment = opts.floorAtZero ? Math.max(delta, -before) : delta
    if (adjustment !== 0) await inventory.adjustInventory([{ inventoryItemId: itemId, locationId, adjustment }])
    await container.resolve(Modules.PRODUCT).updateProductVariants(variantId, { manage_inventory: true, allow_backorder: false })
    await bumpCatalogVersion("changeStock")
    return { before: before as number | null, after: before + adjustment }
  })
}

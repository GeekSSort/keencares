/**
 * Import the KeenCares catalogue from the current Shopify store into Medusa.
 * Safe to re-run: products whose handle already exists are skipped.
 *
 *   Live (reads https://keencares.com/products.json):
 *     yarn import-shopify                                    (local)
 *     npx medusa exec ./src/scripts/import-shopify.js        (production container)
 *
 *   Options (environment variables):
 *     SHOPIFY_URL=https://keencares.com   store to read from
 *     IMPORT_FILE=./data/sample.json      read a saved JSON file instead ({ products, membership })
 *     IMPORT_LIMIT=50                     only import the first N products
 *
 * Mapping:
 *   Shopify "Supplements", "Beauty" ... collections  -> Medusa categories (see setup-store.ts)
 *   Shopify brand collections (NOW, TYNOR, ...)       -> Medusa collections (one brand per product)
 *   best-seller / trending-now / deal-of-the-day      -> product tags (used on the home page)
 *   compare_at_price > price                          -> original price + "Sale" price list
 */
import fs from "fs"
import { ExecArgs } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  Modules,
  PriceListStatus,
  PriceListType,
  ProductStatus,
} from "@medusajs/framework/utils"
import {
  createCollectionsWorkflow,
  createPriceListPricesWorkflow,
  createPriceListsWorkflow,
  createProductTagsWorkflow,
  createProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { KEENCARES_CATEGORIES } from "./setup-store"
import { stripTags } from "../lib/shopify-csv"

type ShopifyVariant = {
  id: number
  title: string
  option1: string | null
  option2?: string | null
  option3?: string | null
  sku: string | null
  available: boolean
  price: string
  compare_at_price: string | null
  grams: number
}
type ShopifyProduct = {
  id: number
  title: string
  handle: string
  body_html: string
  product_type: string
  tags: string[]
  options: { name: string; values: string[] }[]
  variants: ShopifyVariant[]
  images: { src: string }[]
}
type Source = { products: ShopifyProduct[]; membership: Record<string, string[]> }

// Shopify collections that are marketing lists, not brands
export const TAG_COLLECTIONS: Record<string, string> = {
  "best-seller": "best-seller",
  "trending-now": "trending",
  "deal-of-the-day": "deal-of-the-day",
}
const IGNORE_COLLECTIONS = new Set(["usa-supplement", "home"])

const CATEGORY_HANDLES = new Set(KEENCARES_CATEGORIES.map((c) => c.handle))

async function getJson(url: string) {
  const res = await fetch(url, { headers: { "user-agent": "KeenCares-Medusa-Import/1.0" } })
  if (!res.ok) throw new Error(`${res.status} fetching ${url}`)
  return res.json()
}

async function fetchAll(base: string, path: string, key: string) {
  const all: any[] = []
  for (let page = 1; page < 50; page++) {
    const data = await getJson(`${base}${path}${path.includes("?") ? "&" : "?"}limit=250&page=${page}`)
    all.push(...data[key])
    if (data[key].length < 250) break
  }
  return all
}

async function loadSource(logger: any): Promise<Source> {
  if (process.env.IMPORT_FILE) {
    logger.info(`Reading ${process.env.IMPORT_FILE}`)
    return JSON.parse(fs.readFileSync(process.env.IMPORT_FILE, "utf8"))
  }
  const base = (process.env.SHOPIFY_URL || "https://keencares.com").replace(/\/$/, "")
  logger.info(`Downloading catalogue from ${base}`)
  const products = await fetchAll(base, "/products.json", "products")
  const collections = await fetchAll(base, "/collections.json", "collections")
  const membership: Record<string, string[]> = {}
  for (const c of collections) {
    if (!c.products_count || IGNORE_COLLECTIONS.has(c.handle)) continue
    const items = await fetchAll(base, `/collections/${c.handle}/products.json`, "products")
    membership[c.handle] = items.map((p: any) => p.handle)
    membership[`__title__${c.handle}`] = [c.title]
  }
  logger.info(`Found ${products.length} products in ${collections.length} collections`)
  return { products, membership }
}

function htmlToText(html: string) {
  // tags first (until none are left), then entities, &amp; last
  const text = stripTags((html || "")
    .replace(/<\s*(br|\/p|\/li|\/h\d|\/div)\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• "))
  return text
    .replace(/&nbsp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim()
}

const titleCase = (h: string) =>
  h.replace(/-\d+$/, "").split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")

export default async function importShopify({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  const productService = container.resolve(Modules.PRODUCT)
  const salesChannelService = container.resolve(Modules.SALES_CHANNEL)
  const fulfillmentService = container.resolve(Modules.FULFILLMENT)
  const pricingService = container.resolve(Modules.PRICING)

  const src = await loadSource(logger)
  let products = src.products
  if (process.env.IMPORT_LIMIT) products = products.slice(0, Number(process.env.IMPORT_LIMIT))

  // handle -> collections it belongs to
  const productCollections: Record<string, string[]> = {}
  for (const [col, handles] of Object.entries(src.membership)) {
    if (col.startsWith("__title__")) continue
    for (const h of handles) (productCollections[h] ||= []).push(col)
  }

  const [channel] = await salesChannelService.listSalesChannels({ name: "Default Sales Channel" })
  const [profile] = await fulfillmentService.listShippingProfiles({ type: "default" })
  if (!channel || !profile) throw new Error("Run setup-store first.")

  // ---------- categories ----------
  const cats = await productService.listProductCategories(
    { handle: [...CATEGORY_HANDLES] },
    { select: ["id", "handle"] }
  )
  const catId = Object.fromEntries(cats.map((c) => [c.handle, c.id]))

  // ---------- brand collections ----------
  const brandHandles = new Set<string>()
  Object.values(productCollections).flat().forEach((c) => {
    if (!CATEGORY_HANDLES.has(c) && !TAG_COLLECTIONS[c] && !IGNORE_COLLECTIONS.has(c)) brandHandles.add(c)
  })
  const existingCols = await productService.listProductCollections(
    { handle: [...brandHandles] },
    { select: ["id", "handle"] }
  )
  const colId: Record<string, string> = Object.fromEntries(existingCols.map((c) => [c.handle, c.id]))
  const newBrands = [...brandHandles].filter((h) => !colId[h])
  if (newBrands.length) {
    const { result } = await createCollectionsWorkflow(container).run({
      input: {
        collections: newBrands.map((h) => ({
          handle: h,
          title: src.membership[`__title__${h}`]?.[0] || titleCase(h),
        })),
      },
    })
    result.forEach((c: any) => (colId[c.handle] = c.id))
  }

  // ---------- tags ----------
  const tagValues = Object.values(TAG_COLLECTIONS)
  const existingTags = await productService.listProductTags(
    { value: tagValues },
    { select: ["id", "value"] }
  )
  const tagId: Record<string, string> = Object.fromEntries(existingTags.map((t) => [t.value, t.id]))
  const newTags = tagValues.filter((v) => !tagId[v])
  if (newTags.length) {
    const { result } = await createProductTagsWorkflow(container).run({
      input: { product_tags: newTags.map((value) => ({ value })) },
    })
    result.forEach((t: any) => (tagId[t.value] = t.id))
  }

  // ---------- skip products already imported ----------
  const existing = await productService.listProducts(
    { handle: products.map((p) => p.handle) },
    { select: ["handle"], take: products.length + 1 }
  )
  const done = new Set(existing.map((p) => p.handle))
  const todo = products.filter((p) => !done.has(p.handle))
  logger.info(`${todo.length} new products to import (${done.size} already exist)`)

  const salePrices: { handle: string; sku: string; amount: number }[] = []
  const BATCH = 25
  let imported = 0

  for (let i = 0; i < todo.length; i += BATCH) {
    const chunk = todo.slice(i, i + BATCH)
    const input = chunk.map((p) => {
      const cols = productCollections[p.handle] || []
      const brand = cols.find((c) => brandHandles.has(c))
      const optionNames = p.options.map((o) => o.name)
      const single = p.variants.length === 1 && p.options.length === 1 && p.options[0].values[0] === "Default Title"
      const options = single
        ? [{ title: "Pack", values: ["Default"] }]
        : p.options.map((o) => ({ title: o.name, values: o.values }))

      return {
        title: p.title.trim(),
        handle: p.handle,
        description: htmlToText(p.body_html),
        status: ProductStatus.PUBLISHED,
        shipping_profile_id: profile.id,
        thumbnail: p.images[0]?.src,
        images: p.images.map((img) => ({ url: img.src.split("?")[0] })),
        category_ids: cols.filter((c) => catId[c]).map((c) => catId[c]),
        collection_id: brand ? colId[brand] : undefined,
        tag_ids: cols.filter((c) => TAG_COLLECTIONS[c]).map((c) => tagId[TAG_COLLECTIONS[c]]),
        sales_channels: [{ id: channel.id }],
        metadata: { shopify_id: p.id, product_type: p.product_type || undefined },
        options,
        variants: p.variants.map((v, idx) => {
          const price = parseFloat(v.price)
          const compare = v.compare_at_price ? parseFloat(v.compare_at_price) : 0
          const onSale = compare > price
          const sku = v.sku ? `${v.sku}-${v.id}` : `kc-${v.id}`
          if (onSale) salePrices.push({ handle: p.handle, sku, amount: price })
          const variantOptions = single
            ? { Pack: "Default" }
            : Object.fromEntries(
                optionNames.map((n, j) => [n, [v.option1, v.option2, v.option3][j] as string])
              )
          return {
            title: single ? p.title.trim() : v.title,
            sku,
            options: variantOptions,
            weight: v.grams || undefined,
            // Available on Shopify -> always purchasable. Sold out -> tracked with 0 stock.
            manage_inventory: !v.available,
            variant_rank: idx,
            prices: [{ currency_code: "bdt", amount: onSale ? compare : price }],
          }
        }),
      }
    })

    try {
      await createProductsWorkflow(container).run({ input: { products: input as any } })
      imported += chunk.length
      logger.info(`Imported ${imported}/${todo.length}`)
    } catch (e: any) {
      // retry one-by-one so a single bad product doesn't block the rest
      for (const one of input) {
        try {
          await createProductsWorkflow(container).run({ input: { products: [one as any] } })
          imported++
        } catch (err: any) {
          logger.warn(`Skipped "${one.handle}": ${err.message}`)
        }
      }
    }
  }

  // ---------- sale prices (shows the struck-through original price) ----------
  if (salePrices.length) {
    const variants = await productService.listProductVariants(
      { sku: salePrices.map((s) => s.sku) },
      { select: ["id", "sku"], take: salePrices.length + 1 }
    )
    const variantId = Object.fromEntries(variants.map((v) => [v.sku, v.id]))
    const prices = salePrices
      .filter((s) => variantId[s.sku])
      .map((s) => ({ variant_id: variantId[s.sku], amount: s.amount, currency_code: "bdt" }))

    const SALE_LIST = "KeenCares Sale Prices"
    const found = await pricingService.listPriceLists({ q: SALE_LIST }, { select: ["id", "title"] })
    const list = found.find((l) => l.title === SALE_LIST)
    if (list) {
      await createPriceListPricesWorkflow(container).run({ input: { data: [{ id: list.id, prices }] } })
    } else {
      const { result } = await createPriceListsWorkflow(container).run({
        input: {
          price_lists_data: [
            {
              title: SALE_LIST,
              description: "Discounted prices imported from Shopify (compare-at prices)",
              status: PriceListStatus.ACTIVE,
              prices,
            },
          ],
        },
      })
      // "sale" makes the storefront show the original price struck through
      await pricingService.updatePriceLists(
        result.map((l: { id: string }) => ({ id: l.id, type: PriceListType.SALE }))
      )
    }
    logger.info(`Applied ${prices.length} sale prices`)
  }

  logger.info(`Import finished: ${imported} products added.`)
}

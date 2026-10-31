import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules, QueryContext } from "@medusajs/framework/utils"
import {
  completeCartWorkflow,
  createCartWorkflow,
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
  createShippingOptionsWorkflow,
  updateProductVariantsWorkflow,
  beginReceiveReturnWorkflow,
  beginReturnOrderWorkflow,
  confirmReturnReceiveWorkflow,
  confirmReturnRequestWorkflow,
  receiveItemReturnRequestWorkflow,
  refundPaymentWorkflow,
  requestItemReturnWorkflow,
} from "@medusajs/medusa/core-flows"
import { dhakaMidnight, normalizeBdPhone } from "./bd"
import { regionFor } from "./bundles"
import { refreshSalesFor, regularPrices, saleListIds } from "./sales"
import { batchesLeft, validExpiry } from "./expiry"
import { batchesSince, purchaseBatches } from "./batches"
import { getTax, listProductTax } from "./tax"
import { dueLeft, lineRefund, maxDiscount, refundTotal, splitPayment, spreadDiscount } from "./finance"
import { loyaltyForPhone } from "./loyalty"
import { COD_PROVIDER, getOrder, markDelivered, setOrderMeta, shipWholeOrder } from "./orders"
import { readOrders } from "./order-feed"
import { metaOf } from "./order-meta"

/**
 * Sales made at the shop counter. They are ordinary orders, built the same way as a website order (cart -> order),
 * so prices, promotions and the shared stock behave identically. What marks them is metadata.kc_channel = "counter":
 * no confirmation SMS, no call queue, no courier; paid and handed over on the spot.
 */
export const COUNTER = "counter"
export const COUNTER_PAYMENTS = ["cash", "bkash", "card"] as const
export type CounterPayment = (typeof COUNTER_PAYMENTS)[number]
// how a sale can be settled: the three ways money comes in, plus "due" (sold on credit, to be collected later)
export const SALE_PAYMENTS = [...COUNTER_PAYMENTS, "due"] as const
export type SalePayment = (typeof SALE_PAYMENTS)[number]
export const isCounterOrder = (o: { metadata?: Record<string, any> | null }) => metaOf(o).kc_channel === COUNTER

/**
 * How a counter sale was paid, per method. New sales carry it in metadata.kc_counter_parts ({ cash: 300, bkash: 200 });
 * older ones were always paid whole by metadata.kc_counter_payment. `paid` is the money recorded on the order.
 */
export const partsOf = (o: { metadata?: Record<string, any> | null }, paid: number): Record<string, number> =>
  metaOf(o).kc_counter_parts || { [metaOf(o).kc_counter_payment || "cash"]: paid }
const amounts = (list: unknown) => ((list || []) as any[]).reduce((s, x) => s + Number(x.amount || 0), 0)
/** What is still owed on one credit sale: the part sold on credit, less what was collected and what returns took off. */
export const dueLeftOn = (o: { metadata?: Record<string, any> | null }) => {
  const m = metaOf(o)
  return dueLeft(Number(m.kc_counter_parts?.due || 0), amounts(m.kc_due_paid), amounts((m.kc_returns || []).filter((r) => r.by === "due")))
}

const OPTION_NAME = "Shop counter"

/** The ৳0 "handed over in the shop" delivery option. Hidden from the website (enabled_in_store = false); made on first use. */
async function counterOption(container: MedusaContainer, regionId: string) {
  const fulfillment = container.resolve(Modules.FULFILLMENT)
  const [existing] = await fulfillment.listShippingOptions({ name: OPTION_NAME }, { take: 1 })
  if (existing) return existing
  // same service zone and shipping profile as the delivery options, so it covers every product
  const [like] = await fulfillment.listShippingOptions({}, { take: 1, select: ["id", "service_zone_id", "shipping_profile_id", "provider_id"] })
  if (!like) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No delivery options are set up yet. Run the store setup first.")
  const { result } = await createShippingOptionsWorkflow(container).run({
    input: [
      {
        name: OPTION_NAME,
        price_type: "flat",
        provider_id: like.provider_id,
        service_zone_id: like.service_zone_id,
        shipping_profile_id: like.shipping_profile_id,
        type: { label: OPTION_NAME, description: "Handed over in the shop", code: "shop-counter" },
        prices: [{ currency_code: "bdt", amount: 0 }, { region_id: regionId, amount: 0 }],
        rules: [
          { attribute: "enabled_in_store", value: "false", operator: "eq" },
          { attribute: "is_return", value: "false", operator: "eq" },
        ],
      },
    ] as any,
  })
  return result[0]
}

export type CounterItem = {
  variant_id: string; product_id: string; title: string; variant_title: string | null; sku: string | null; barcode: string | null
  thumbnail: string | null; price: number; was: number; available: number | null
  // percent of sales tax on this product (the shop's rate, or the product's own); 0 when the shop charges none
  tax_rate: number
}

const VARIANT_FIELDS = [
  "id", "title", "sku", "barcode", "manage_inventory", "allow_backorder",
  "inventory_items.required_quantity", "inventory_items.inventory.location_levels.available_quantity",
  "product.id", "product.title", "product.thumbnail", "product.status",
  "calculated_price.*",
]

export async function pricedVariants(container: MedusaContainer, filters: Record<string, unknown>, take: number): Promise<CounterItem[]> {
  const region = await regionFor(container)
  if (!region) return []
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "variant",
    fields: VARIANT_FIELDS,
    filters,
    pagination: { take },
    context: { calculated_price: QueryContext({ region_id: region.id, currency_code: region.currency_code }) },
  })
  const tax = await getTax(container)
  const own = new Map(tax.on ? (await listProductTax(container)).map((p) => [p.product_id, p.rate]) : [])
  return (data as any[])
    .filter((v) => v.product?.status === "published")
    .map((v) => {
      // units on the shelf; null when the product's stock is not tracked
      const available = v.manage_inventory && !v.allow_backorder
        ? Math.min(
            ...((v.inventory_items || []) as any[]).map((ii) =>
              Math.floor(((ii.inventory?.location_levels || []) as any[]).reduce((s, l) => s + Number(l.available_quantity || 0), 0) / Math.max(1, Number(ii.required_quantity) || 1))
            ),
            Infinity
          )
        : null
      return {
        variant_id: v.id, product_id: v.product.id, title: v.product.title,
        // imported products have one variant named after the product; only a real choice (size, flavour) is worth showing
        variant_title: ["Default variant", "Default", v.product.title].includes(v.title) ? null : v.title,
        sku: v.sku, barcode: v.barcode, thumbnail: v.product.thumbnail,
        price: Number(v.calculated_price?.calculated_amount ?? 0), was: Number(v.calculated_price?.original_amount ?? 0),
        available: available === Infinity ? null : available,
        tax_rate: tax.on ? own.get(v.product.id) ?? tax.rate : 0,
      }
    })
}

/** A scanned or typed code that matches a barcode or SKU exactly wins; otherwise products are searched by name. */
export async function findCounterItems(container: MedusaContainer, q: string) {
  const code = q.trim()
  if (!code) return { exact: false, items: [] as CounterItem[] }
  const exact = await pricedVariants(container, { $or: [{ barcode: code }, { ean: code }, { upc: code }, { sku: code }] }, 5)
  if (exact.length) return { exact: true, items: exact }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products } = await query.graph({ entity: "product", fields: ["id", "variants.id"], filters: { q: code, status: "published" } as any, pagination: { take: 8 } })
  const ids = (products as any[]).flatMap((p) => (p.variants || []).map((v: any) => v.id))
  return { exact: false, items: ids.length ? await pricedVariants(container, { id: ids }, 40) : [] }
}

/** Products for the till's grid: one category (or all), alphabetical, a page at a time. */
export async function listCounterItems(container: MedusaContainer, opts: { category_id?: string; offset?: number; limit?: number }) {
  const take = Math.min(opts.limit || 40, 100)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products, metadata } = await query.graph({
    entity: "product",
    fields: ["id", "variants.id"],
    filters: { status: "published", ...(opts.category_id ? { categories: { id: opts.category_id } } : {}) } as any,
    pagination: { take, skip: opts.offset || 0, order: { title: "ASC" } },
  })
  const ids = (products as any[]).flatMap((p) => (p.variants || []).map((v: any) => v.id))
  const items = ids.length ? await pricedVariants(container, { id: ids }, 400) : []
  // the variant query returns in its own order; put the tiles back in alphabetical order
  items.sort((a, b) => a.title.localeCompare(b.title))
  return { items, count: metadata?.count ?? items.length, offset: opts.offset || 0, limit: take }
}

/** At or under this many on the shelf, a product counts as running low. */
export const LOW_STOCK = 5
export type StockStatus = "in" | "low" | "out" | "uncounted"

/**
 * Every product with its shelf count, for the admin Stock page. "stocked" is what was last counted minus what has
 * shipped since; "reserved" is promised to orders that have not shipped yet; "available" is what can still be sold.
 */
/** What can be missing on a product, for the Inventory page's "missing" filter. */
export const STOCK_MISSING = ["cost", "barcode", "expiry"] as const

export async function listStock(container: MedusaContainer, opts: { q?: string; status?: string; category?: string; missing?: string; offset?: number; limit?: number }) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "variant",
    fields: [
      "id", "title", "sku", "barcode", "manage_inventory", "allow_backorder", "metadata", "product.metadata", "product.id", "product.title", "product.thumbnail", "product.status", "product.categories.id",
      "inventory_items.inventory.location_levels.stocked_quantity", "inventory_items.inventory.location_levels.reserved_quantity",
    ],
    // ponytail: loads every variant and filters in memory, because status depends on stock levels; fine to a few thousand products
    pagination: { take: 5000 },
  })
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
      status, stocked: tracked ? stocked : null, reserved: tracked ? reserved : 0, available: tracked ? available : null,
      cost: costOf(v),
      expiry: validExpiry(v.product?.metadata?.kc_expiry) ? (v.product.metadata.kc_expiry as string) : null,
      expiry_at: v.product?.metadata?.kc_expiry_at as string | undefined,
      categories: ((v.product?.categories || []) as any[]).map((c) => c.id as string),
    }
  }).sort((a, b) => a.title.localeCompare(b.title))

  const word = (opts.q || "").trim().toLowerCase()
  const lacks = { cost: (r: (typeof rows)[number]) => r.cost === null, barcode: (r: (typeof rows)[number]) => !r.barcode, expiry: (r: (typeof rows)[number]) => !r.expiry }[opts.missing || ""]
  const found = rows.filter((r) => (!word || [r.title, r.sku, r.barcode].some((t) => t?.toLowerCase().includes(word))) && (!opts.category || r.categories.includes(opts.category)) && (!lacks || lacks(r)))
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
  }
}

/** What one unit cost the shop to buy (variant.metadata.kc_cost), or null when it has not been entered. */
export const costOf = (v: { metadata?: Record<string, any> | null } | null | undefined) => {
  const n = Number(v?.metadata?.kc_cost)
  return v?.metadata?.kc_cost != null && v.metadata.kc_cost !== "" && Number.isFinite(n) && n >= 0 ? n : null
}

/** Saves the buying price of one unit; null clears it. Profit on the dashboard is worked out from this. */
export async function setCost(container: MedusaContainer, variantId: string, cost: number | null) {
  const products = container.resolve(Modules.PRODUCT)
  const [variant] = await products.listProductVariants({ id: variantId }, { take: 1, select: ["id", "metadata"] })
  if (!variant) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found")
  await products.updateProductVariants(variantId, { metadata: { ...(variant.metadata || {}), kc_cost: cost } })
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
    if (amount > Number(cp.original_amount ?? 0)) await base(cp.original_price?.id, amount)
  }
  if (autoSale) await refreshSalesFor(container, variantId)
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
 */
export async function setStock(container: MedusaContainer, variantId: string, quantity: number) {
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
  if (level) await inventory.updateInventoryLevels([{ inventory_item_id: itemId, location_id: location.id, stocked_quantity: quantity }])
  else await inventory.createInventoryLevels([{ inventory_item_id: itemId, location_id: location.id, stocked_quantity: quantity }])
  await container.resolve(Modules.PRODUCT).updateProductVariants(variantId, { manage_inventory: true, allow_backorder: false })
}

const phoneForms = (p: string) => [p, "+88" + p, "88" + p]

/**
 * Who a mobile number belongs to, for the till. The number is the customer's ID: no name is asked for.
 * Returns their name if they have an account, and how many orders (website or counter) carry this number.
 */
export async function counterCustomer(container: MedusaContainer, rawPhone: string) {
  const phone = normalizeBdPhone(rawPhone)
  if (!phone) return null
  const [account] = await container.resolve(Modules.CUSTOMER).listCustomers({ phone: phoneForms(phone), has_account: true } as any, { take: 1 })
  const orders = await container.resolve(Modules.ORDER).listOrders({ shipping_address: { phone: phoneForms(phone) } } as any, { select: ["id"], take: 200 })
  return {
    phone,
    customer_id: (account?.id as string) || null,
    name: [account?.first_name, account?.last_name].filter(Boolean).join(" ") || null,
    orders: orders.length,
    // what this number still owes the shop from sales on credit
    due: (await listDues(container)).customers.find((c) => c.phone === phone)?.owed || 0,
    // their loyalty points, null while the programme is off
    loyalty: await loyaltyForPhone(container, phone),
  }
}

export type CounterSaleInput = {
  items: { variant_id: string; quantity: number }[]
  payment: SalePayment
  // a second method that took a fixed part of the total; `payment` takes the rest
  also?: { method: SalePayment; amount: number } | null
  phone?: string | null
  name?: string | null
  promo_code?: string | null
  transaction_id?: string | null
  discount?: number | null
}
/**
 * Set by the server, never taken from the browser. `discount_max_percent` comes from the login's role.
 * `offline` marks a sale that was already made at the counter while the internet was down (lib/offline.ts):
 * the goods and the money have changed hands, so checks that would refuse it are skipped and it is tagged.
 */
export type SaleLimits = { discount_max_percent?: number | null; offline?: { id: string; receipt: string; sold_at: string; charged: number } }

const TRX_FORMAT = /^[A-Z0-9]{8,12}$/

/**
 * The sale's own rules, checked before anything is built: a valid mobile number, credit only to a person, a well-formed
 * bKash transaction ID (an offline sale is exempt: the money has already changed hands). Throws a MedusaError.
 */
export function checkSale(input: Pick<CounterSaleInput, "payment" | "also" | "phone" | "transaction_id">, limits: SaleLimits = {}) {
  const phone = input.phone ? normalizeBdPhone(input.phone) : null
  if (input.phone && !phone) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That mobile number is not valid (01XXXXXXXXX)")
  const methods = [input.payment, input.also?.method].filter(Boolean) as SalePayment[]
  // credit is given to a person: without a number there is nobody to collect from
  if (methods.includes("due") && !phone) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter the customer's mobile number to sell on credit")
  // bKash: the sale is tied to the transaction the customer shows, so the money can be matched in the bKash statement
  const trx = (input.transaction_id || "").trim().toUpperCase()
  const needsTrx = methods.includes("bkash") && !limits.offline
  if (needsTrx && !TRX_FORMAT.test(trx)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter the bKash transaction ID from the customer's payment message (letters and numbers, like AGK7X2L9QP)")
  return { phone, methods, trx, needsTrx }
}

/** One payment pays for one sale: the order that already used this bKash transaction ID, if any (`exceptOrderId` = the sale being edited). */
export const findUsedTrx = <T extends { id: string; metadata?: Record<string, any> | null }>(recent: T[], trx: string, exceptOrderId?: string) =>
  recent.find((o) => o.id !== exceptOrderId && o.metadata?.kc_counter_trx === trx)
const usedTrxMessage = (o: { display_id?: number }) => `This bKash transaction ID was already used for sale KC-${o.display_id}`

/**
 * A discount given at the till, as the line adjustments to add: shared over the lines by value (spreadDiscount), refused when it
 * is more than the sale or more than the login may give (`maxPercent`, from the role, never from the browser). `total` of a line is
 * its price times quantity less what a promo code already took off. When shelf prices include tax, so does the discount: ৳15 off
 * means the customer pays ৳15 less; without the flag the tax is added to the discount and ৳15 takes ৳17.25 off at 15% VAT.
 */
export function planDiscount(lines: { id: string; inclusive: boolean; total: number }[], discount: number, maxPercent?: number | null) {
  if (!lines.length || lines.some((l) => !Number.isFinite(l.total))) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "Could not work out the sale total for the discount. The sale was not made.")
  const worth = lines.reduce((s, l) => s + l.total, 0)
  if (discount > worth) throw new MedusaError(MedusaError.Types.INVALID_DATA, `The discount (৳${discount}) is more than the sale (৳${worth})`)
  if (maxPercent != null && discount > maxDiscount(worth, maxPercent))
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `This login can give up to ${maxPercent}% off (৳${maxDiscount(worth, maxPercent)} on this sale). Ask the owner for more.`)
  const shares = spreadDiscount(lines.map((l) => l.total), discount)
  return lines.map((l, i) => ({ item_id: l.id, amount: shares[i], code: "COUNTER", description: "Discount at the counter", is_tax_inclusive: l.inclusive })).filter((a) => a.amount > 0)
}

/** Rings up a counter sale: order placed, payment recorded, items handed over. Returns the order id. */
export async function sellAtCounter(container: MedusaContainer, input: CounterSaleInput, staffId?: string, limits: SaleLimits = {}) {
  try {
    return await ringUp(container, input, staffId, limits)
  } catch (e: any) {
    // the last pieces sold (here or on the website) between scanning and paying
    if (/required inventory/i.test(String(e?.message))) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "There is not enough stock left for this sale. Check the quantities and try again.")
    throw e
  }
}

async function ringUp(container: MedusaContainer, input: CounterSaleInput, staffId?: string, limits: SaleLimits = {}) {
  const region = await regionFor(container)
  if (!region) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No region is set up")
  const { phone, methods, trx, needsTrx } = checkSale(input, limits)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  if (needsTrx) {
    // ponytail: scans 90 days of orders in memory (every one of them, however many); index the ID in its own column when that gets slow
    const recent = await readOrders(container, { fields: ["id", "display_id", "metadata"], filters: { created_at: { $gte: dhakaMidnight(90) } } })
    const used = findUsedTrx(recent, trx)
    if (used) throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, usedTrxMessage(used))
  }

  const { data: channels } = await query.graph({ entity: "sales_channel", fields: ["id"], pagination: { take: 1, order: { created_at: "ASC" } } })
  const option = await counterOption(container, region.id)

  // the mobile number identifies the customer: a sale to a number with an account goes into that account
  const known = phone ? await counterCustomer(container, phone) : null
  const [first, ...rest] = (input.name || known?.name || "").trim().split(/\s+/).filter(Boolean)
  const address = { first_name: first || "Walk-in", last_name: rest.join(" ") || (first ? "" : "customer"), phone: phone || "", address_1: "Shop counter", city: "Dhaka City", country_code: "bd" }
  const { result: cart } = await createCartWorkflow(container).run({
    input: {
      region_id: region.id,
      sales_channel_id: (channels[0] as any)?.id,
      currency_code: region.currency_code,
      customer_id: known?.customer_id || undefined,
      // same placeholder rule as the website: orders group by phone and the address is never mailed
      email: phone ? `${phone}@phone.invalid` : "counter@phone.invalid",
      shipping_address: address,
      billing_address: address,
      items: input.items,
      promo_codes: input.promo_code ? [input.promo_code.trim().toUpperCase()] : undefined,
      // copied onto the order: tells the order.placed subscriber and the order desk to leave this one alone
      metadata: { kc_channel: COUNTER, kc_confirmation: "confirmed", kc_confirmed_by: "staff", kc_payment: "prepaid", kc_counter_payment: input.payment, kc_counter_trx: methods.includes("bkash") ? trx : null, kc_counter_discount: input.discount || null, kc_staff: staffId || null, kc_phone: phone, ...(limits.offline ? { kc_offline: limits.offline } : {}) },
    } as any,
  })

  // A discount given at the till: taken off the lines as adjustments, shared by value, before the payment is set up.
  // It then flows into the order like any discount: the receipt, later refunds and profit all see the reduced price.
  if (input.discount) {
    // a line is worth its price times quantity, less what a promo code already took off (totals are not stored on a cart)
    const { data: priced } = await query.graph({ entity: "cart", fields: ["id", "items.id", "items.unit_price", "items.quantity", "items.is_tax_inclusive", "items.adjustments.amount"], filters: { id: cart.id } })
    const lines = (((priced[0] as any)?.items || []) as any[]).map((i) => ({
      id: i.id as string,
      inclusive: !!i.is_tax_inclusive,
      total: Number(i.unit_price) * Number(i.quantity) - ((i.adjustments || []) as any[]).reduce((t, x) => t + Number(x.amount || 0), 0),
    }))
    await container.resolve(Modules.CART).addLineItemAdjustments(planDiscount(lines, input.discount, limits.discount_max_percent) as any)
  }

  // added through the cart module: the option is hidden from the store API on purpose, so the store workflow would refuse it
  await container.resolve(Modules.CART).addShippingMethods([{ cart_id: cart.id, name: OPTION_NAME, amount: 0, shipping_option_id: option.id }] as any)
  await createPaymentCollectionForCartWorkflow(container).run({ input: { cart_id: cart.id } })
  const { data: carts } = await query.graph({ entity: "cart", fields: ["id", "payment_collection.id"], filters: { id: cart.id } })
  await createPaymentSessionsWorkflow(container).run({ input: { payment_collection_id: (carts[0] as any).payment_collection.id, provider_id: COD_PROVIDER } })
  const { result } = await completeCartWorkflow(container).run({ input: { id: cart.id } })

  // The sale is recorded at this point. Handing over and recording the money follow; if either fails the order
  // still exists, so the caller gets the id plus a warning rather than an error that would invite a second sale.
  let warning: string | undefined
  let parts: Record<string, number> = {}
  try {
    const order = await getOrder(container, result.id)
    // which method took how much; the cash part is what goes into the drawer, the "due" part is owed by the customer
    parts = splitPayment(Number(order!.total), input.payment, input.also)
    await setOrderMeta(container, order!, { kc_counter_parts: parts })
    await shipWholeOrder(container, order!, { tracking_number: `COUNTER-${order!.display_id}` })
    await markDelivered(container, (await getOrder(container, result.id))!)
  } catch (e: any) {
    warning = `Sale saved, but it could not be marked as handed over: ${e.message}. Open the order to finish it.`
    container.resolve(ContainerRegistrationKeys.LOGGER).error(`[counter] ${result.id}: ${e.message}`)
  }
  const placed = await getOrder(container, result.id)
  return { order_id: result.id as string, display_id: placed?.display_id as number | undefined, total: Number(placed?.total ?? 0), parts, warning }
}

/**
 * Corrects how a counter sale was paid, when the cashier pressed the wrong one (cash instead of bKash, say).
 * It changes which total the money is counted under, so the drawer and the day's figures follow.
 */
export async function editCounterPayment(container: MedusaContainer, orderId: string, input: { payment: CounterPayment; transaction_id?: string | null }) {
  const order = await getOrder(container, orderId)
  if (!order || !isCounterOrder(order)) throw new MedusaError(MedusaError.Types.NOT_FOUND, "That is not a counter sale")
  const was = Object.keys(partsOf(order, 0))
  if (was.length > 1 || was[0] === "due") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "A sale paid in two parts or on credit cannot be changed here. Take it back as a return and ring it up again.")
  const trx = (input.transaction_id || "").trim().toUpperCase()
  if (input.payment === "bkash") {
    if (!/^[A-Z0-9]{8,12}$/.test(trx)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Enter the bKash transaction ID (letters and numbers, like AGK7X2L9QP)")
    const recent = await readOrders(container, { fields: ["id", "display_id", "metadata"], filters: { created_at: { $gte: dhakaMidnight(90) } } })
    const used = findUsedTrx(recent, trx, orderId)
    if (used) throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, usedTrxMessage(used))
  }
  await setOrderMeta(container, order, { kc_counter_payment: input.payment, kc_counter_trx: input.payment === "bkash" ? trx : null, ...(order.metadata?.kc_counter_parts ? { kc_counter_parts: { [input.payment]: Number(Object.values(order.metadata.kc_counter_parts)[0]) } } : {}) })
  return { order_id: orderId, payment: input.payment }
}

/**
 * Money that moved at the counter after the sale itself, in a period, per method: refunds given back
 * (order.metadata.kc_returns) and credit collected from customers (order.metadata.kc_due_paid).
 * A refund "by due" is not money: it only lowers what the customer owes.
 */
export async function movesSince(container: MedusaContainer, since: Date, until?: Date) {
  // both rewrite the order's metadata, so every order touched since then was updated since then
  const data = await readOrders(container, { fields: ["id", "metadata"], filters: { updated_at: { $gte: since } } })
  const blank = () => Object.fromEntries(COUNTER_PAYMENTS.map((p) => [p, 0])) as Record<string, number>
  const refunds = blank(), collected = blank()
  const inside = (at: string) => new Date(at).getTime() >= since.getTime() && (!until || new Date(at).getTime() < until.getTime())
  for (const o of data as any[]) {
    for (const r of (o.metadata?.kc_returns || []) as any[]) if (inside(r.at)) refunds[r.by] = (refunds[r.by] || 0) + Number(r.amount || 0)
    for (const c of (o.metadata?.kc_due_paid || []) as any[]) if (inside(c.at)) collected[c.by] = (collected[c.by] || 0) + Number(c.amount || 0)
  }
  return { refunds, collected }
}
/** Money given back at the counter since a moment, per refund method. */
export const refundsSince = async (container: MedusaContainer, since: Date) => (await movesSince(container, since)).refunds

/* ---------- sales on credit (baki) ---------- */

/** Everyone who owes the shop, biggest first, with the credit sales behind each amount (oldest first). */
export async function listDues(container: MedusaContainer) {
  // ponytail: reads every order to find the credit sales; give credit its own table when this gets slow (it used to stop at 20,000 and drop the newest)
  const data = await readOrders(container, {
    fields: ["id", "display_id", "created_at", "status", "metadata", "shipping_address.first_name", "shipping_address.last_name", "shipping_address.phone"],
    filters: { status: { $ne: "canceled" } }, order: "ASC",
  })
  const by = new Map<string, { phone: string; name: string; owed: number; sales: { order_id: string; display_id: number; created_at: string; due: number; left: number; paid: any[] }[] }>()
  for (const o of data as any[]) {
    const left = dueLeftOn(o)
    if (left <= 0) continue
    const phone = (o.metadata?.kc_phone || normalizeBdPhone(o.shipping_address?.phone) || "") as string
    const c = by.get(phone) || { phone, name: "", owed: 0, sales: [] }
    c.name = c.name || [o.shipping_address?.first_name, o.shipping_address?.last_name].filter((n: string) => n && !["Walk-in", "customer"].includes(n)).join(" ")
    c.owed = Math.round((c.owed + left) * 100) / 100
    c.sales.push({ order_id: o.id, display_id: o.display_id, created_at: o.created_at, due: Number(o.metadata.kc_counter_parts.due), left, paid: (o.metadata.kc_due_paid || []) as any[] })
    by.set(phone, c)
  }
  const customers = [...by.values()].sort((a, b) => b.owed - a.owed)
  return { customers, total: Math.round(customers.reduce((s, c) => s + c.owed, 0) * 100) / 100 }
}

/**
 * Records money a customer paid towards what they owe. It goes against their credit sales, oldest first, so the
 * cashier only needs the number and the amount. Cash collected goes into the drawer like a cash sale.
 */
export async function collectDue(container: MedusaContainer, input: { phone: string; amount: number; by: CounterPayment }, staffId?: string) {
  const phone = normalizeBdPhone(input.phone)
  const customer = phone ? (await listDues(container)).customers.find((c) => c.phone === phone) : null
  if (!customer) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This number does not owe anything")
  const amount = Math.round(input.amount * 100) / 100
  if (amount > customer.owed) throw new MedusaError(MedusaError.Types.INVALID_DATA, `This customer only owes ৳${customer.owed}`)
  let left = amount
  for (const s of customer.sales) {
    if (left <= 0) break
    const part = Math.round(Math.min(left, s.left) * 100) / 100
    await setOrderMeta(container, { id: s.order_id }, { kc_due_paid: [...s.paid, { at: new Date().toISOString(), amount: part, by: input.by, staff: staffId || null }] })
    left = Math.round((left - part) * 100) / 100
  }
  return { phone: customer.phone, name: customer.name, collected: amount, by: input.by, still_owed: Math.round((customer.owed - amount) * 100) / 100 }
}

/**
 * Counter sales since midnight in Dhaka, for the till's top bar. Per payment method: what was taken (the payment
 * amounts, which do not change when items come back later) and what was refunded today. Net = taken - refunded.
 */
export async function counterSummary(container: MedusaContainer) {
  const since = dhakaMidnight()
  // ponytail: reads the day's orders and filters in memory; filter in SQL when a day is thousands of orders
  const data = await readOrders(container, {
    fields: ["id", "display_id", "created_at", "total", "status", "metadata", "shipping_address.first_name", "shipping_address.phone",
      "payment_collections.payments.amount", "payment_collections.payments.captured_at"],
    filters: { created_at: { $gte: since }, status: { $ne: "canceled" } },
  })
  const sales = (data as any[]).filter(isCounterOrder)
  const paidOn = (o: any) => ((o.payment_collections || []) as any[]).flatMap((pc) => pc.payments || []).filter((p) => p.captured_at).reduce((s, p) => s + Number(p.amount), 0)
  const taken: Record<string, number> = Object.fromEntries(COUNTER_PAYMENTS.map((p) => [p, 0]))
  let credit = 0 // sold on credit today: no money came in for it
  for (const o of sales) for (const [method, amount] of Object.entries(partsOf(o, paidOn(o)))) {
    if (method === "due") credit += Number(amount); else taken[method] = (taken[method] || 0) + Number(amount)
  }
  const { refunds, collected } = await movesSince(container, since)
  // money customers paid today towards older credit counts as taken today, under the method they paid with
  for (const p of COUNTER_PAYMENTS) taken[p] += collected[p] || 0
  // only real money: a refund "by due" just lowers what a customer owes
  const sum = (r: Record<string, number>) => COUNTER_PAYMENTS.reduce((a, p) => a + (r[p] || 0), 0)
  const tax = await getTax(container)
  return {
    since,
    // so the till can show the same total the server will charge
    tax: { on: tax.on, name: tax.name, included: tax.included },
    count: sales.length,
    taken,
    refunds,
    credit: Math.round(credit * 100) / 100,
    collected: Math.round(sum(collected) * 100) / 100,
    // what each method holds after today's refunds; for cash this is today's change in the drawer
    by_payment: Object.fromEntries(COUNTER_PAYMENTS.map((p) => [p, (taken[p] || 0) - (refunds[p] || 0)])),
    total: sum(taken) - sum(refunds),
    recent: sales.slice(0, 10).map((o) => ({ id: o.id, display_id: o.display_id, created_at: o.created_at, total: Number(o.total), payment: o.metadata.kc_counter_payment, parts: partsOf(o, paidOn(o)), transaction_id: o.metadata.kc_counter_trx || null, phone: o.shipping_address?.phone || null })),
  }
}

/* ---------- returns at the counter ---------- */

/** What a receipt or invoice barcode / QR code holds: KC209 (also typed as KC-209, #209 or 209). */
export const receiptNumber = (code: string) => Number(/^(?:KC-?|#)?(\d{1,9})$/i.exec(String(code).trim())?.[1] || 0) || null

const RETURN_FIELDS = [
  "id", "display_id", "created_at", "status", "total", "metadata", "shipping_address.first_name", "shipping_address.last_name", "shipping_address.phone",
  "items.id", "items.title", "items.product_title", "items.variant_title", "items.thumbnail", "items.quantity", "items.total",
  "items.detail.delivered_quantity", "items.detail.return_requested_quantity", "items.detail.return_received_quantity",
  "payment_collections.payments.id", "payment_collections.payments.amount", "payment_collections.payments.captured_at",
  "payment_collections.payments.refunds.amount",
]

/** A receipt printed while the till was offline ("OFF-261005-1406-3") -> the order it became when it was sent to the server. */
async function offlineReceipt(container: MedusaContainer, code: string) {
  const receipt = code.trim().toUpperCase()
  if (!/^OFF-[0-9-]+$/.test(receipt)) return null
  // ponytail: scans four months of orders for the offline receipt number; give it its own column when that gets slow
  const data = await readOrders(container, { fields: ["id", "display_id", "metadata"], filters: { created_at: { $gte: dhakaMidnight(120) } } })
  const found = data.find((o) => o.metadata?.kc_offline?.receipt === receipt)
  if (!found) throw new MedusaError(MedusaError.Types.NOT_FOUND, `No sale has the offline receipt ${receipt}. If it was made today, it may not have been sent to the server yet.`)
  return found.display_id as number
}

/** The order a scanned receipt belongs to, with what can still be brought back and what each piece refunds. */
export async function findReturnOrder(container: MedusaContainer, code: string) {
  const display_id = (await offlineReceipt(container, code)) ?? receiptNumber(code)
  if (!display_id) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That is not a receipt number. Scan the barcode on the receipt, or type the number (KC-209).")
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: RETURN_FIELDS, filters: { display_id } as any })
  const o = data[0] as any
  if (!o) throw new MedusaError(MedusaError.Types.NOT_FOUND, `No order has the number KC-${display_id}`)
  const pays = ((o.payment_collections || []) as any[]).flatMap((pc) => pc.payments || []).filter((p) => p.captured_at)
  const paid = pays.reduce((s, p) => s + Number(p.amount), 0)
  const refunded = pays.reduce((s, p) => s + ((p.refunds || []) as any[]).reduce((r, x) => r + Number(x.amount), 0), 0)
  return {
    id: o.id as string,
    display_id: o.display_id as number,
    created_at: o.created_at,
    canceled: o.status === "canceled",
    counter: isCounterOrder(o),
    payment: (o.metadata?.kc_counter_payment || null) as SalePayment | null,
    // what the customer still owes on this sale; a return can be taken off it instead of handing money back
    due_left: dueLeftOn(o),
    name: [o.shipping_address?.first_name, o.shipping_address?.last_name].filter(Boolean).join(" "),
    phone: o.shipping_address?.phone || null,
    total: Number(o.total),
    paid,
    refunded,
    items: ((o.items || []) as any[]).map((i) => {
      const d = i.detail || {}
      const back = Number(d.return_requested_quantity || 0) + Number(d.return_received_quantity || 0)
      return {
        id: i.id as string,
        title: (i.product_title || i.title) as string,
        variant_title: i.variant_title && i.variant_title !== "Default Title" && i.variant_title !== (i.product_title || i.title) ? (i.variant_title as string) : null,
        thumbnail: (i.thumbnail || null) as string | null,
        quantity: Number(i.quantity),
        returned: back,
        // only what the customer actually received can come back
        returnable: Math.max(0, Number(d.delivered_quantity || 0) - back),
        // what the customer paid for the pieces not yet returned (discounts included), and how many those are;
        // the refund for q pieces is lineRefund(line_total, remaining, q) in lib/finance.ts
        line_total: Number(i.total),
        remaining: Math.max(0, Number(i.quantity) - back),
        unit_refund: lineRefund(Number(i.total), Math.max(0, Number(i.quantity) - back), 1),
      }
    }),
  }
}

export type CounterReturnInput = { order_id: string; items: { id: string; quantity: number }[]; refund_by: SalePayment; note?: string | null }

/**
 * Takes items back over the counter: the return is recorded on the order, the items go back on the shelf
 * (for products whose stock is counted) and the money is recorded as refunded. One step for the cashier.
 */
export async function returnAtCounter(container: MedusaContainer, input: CounterReturnInput, staffId?: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: ["id", "display_id"], filters: { id: input.order_id } })
  if (!data[0]) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found")
  const order = await findReturnOrder(container, String((data[0] as any).display_id))
  if (order.canceled) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This order was cancelled, so nothing can be returned on it")

  if (new Set(input.items.map((i) => i.id)).size !== input.items.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The same product is listed twice on this return")
  const refundLines = input.items.map((line) => {
    const item = order.items.find((i) => i.id === line.id)
    if (!item) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That product is not on this receipt")
    if (line.quantity > item.returnable) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `Only ${item.returnable} of "${item.title}" can still be returned`)
    return { lineTotal: item.line_total, remaining: item.remaining, quantity: line.quantity }
  })
  // never more than was paid and not yet refunded
  const amount = refundTotal(refundLines, order.paid, order.refunded)
  if (input.refund_by === "due" && amount > order.due_left)
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, order.due_left > 0 ? `Only ৳${order.due_left} is still owed on this sale, and this return is worth ৳${amount}. Give the money back as cash instead.` : "Nothing is owed on this sale. Give the money back as cash, bKash or card.")

  const [location] = await container.resolve(Modules.STOCK_LOCATION).listStockLocations({}, { take: 1 })
  if (!location) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No stock location is set up. Run the store setup first.")

  const by = staffId || undefined
  const { result: change } = await beginReturnOrderWorkflow(container).run({ input: { order_id: order.id, location_id: location.id, created_by: by } })
  const return_id = (change as any).return_id as string
  await requestItemReturnWorkflow(container).run({ input: { return_id, items: input.items.map((i) => ({ id: i.id, quantity: i.quantity, internal_note: input.note || undefined })) } })
  await confirmReturnRequestWorkflow(container).run({ input: { return_id, confirmed_by: by } as any })
  // the items are in the cashier's hands, so they are received straight away; this is what puts stock back
  await beginReceiveReturnWorkflow(container).run({ input: { return_id, created_by: by } })
  await receiveItemReturnRequestWorkflow(container).run({ input: { return_id, items: input.items.map((i) => ({ id: i.id, quantity: i.quantity })) } })
  await confirmReturnReceiveWorkflow(container).run({ input: { return_id, confirmed_by: by } as any })

  // The items are back at this point. If recording the money fails the return still stands, so say so instead of failing.
  let warning: string | undefined
  if (amount > 0) {
    try {
      const { data: fresh } = await query.graph({ entity: "order", fields: ["payment_collections.payments.id", "payment_collections.payments.amount", "payment_collections.payments.captured_at", "payment_collections.payments.refunds.amount"], filters: { id: order.id } })
      let left = amount
      for (const p of ((fresh[0] as any).payment_collections || []).flatMap((pc: any) => pc.payments || [])) {
        if (!p.captured_at || left <= 0) continue
        const room = Number(p.amount) - ((p.refunds || []) as any[]).reduce((r, x) => r + Number(x.amount), 0)
        const part = Math.min(left, room)
        if (part <= 0) continue
        await refundPaymentWorkflow(container).run({ input: { payment_id: p.id, amount: part, created_by: by } })
        left -= part
      }
    } catch (e: any) {
      warning = `Items returned, but the refund of ৳${amount} was not recorded: ${e.message}. Open the order to record it.`
      container.resolve(ContainerRegistrationKeys.LOGGER).error(`[counter] return ${order.id}: ${e.message}`)
    }
  }
  const full = await getOrder(container, order.id)
  await setOrderMeta(container, full!, {
    kc_returns: [...((full!.metadata?.kc_returns as any[]) || []), { at: new Date().toISOString(), amount, by: input.refund_by, staff: staffId || null, note: input.note || null, items: input.items }],
  })
  return { order_id: order.id, display_id: order.display_id, refunded: amount, refund_by: input.refund_by, warning }
}

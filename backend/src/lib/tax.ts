import { MedusaContainer } from "@medusajs/framework/types"
import { graphAll, readRows } from "./read-all"
import { saveStoreMeta } from "./store-meta"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"

/**
 * Sales tax for the shop: VAT in Bangladesh, Saudi Arabia and the UAE, GST in India and Singapore, none in some
 * places. The owner sets it on the admin Tax page; nothing here is fixed to one country.
 *
 *   on        whether the shop charges the tax at all
 *   name      what it is called on receipts ("VAT", "GST", "Sales tax")
 *   rate      percent
 *   included  true:  shelf prices already contain the tax (usual in shops); the customer pays the same,
 *                    and the tax is the part of the price that belongs to the government
 *             false: the tax is added on top at checkout and at the till
 *   number    the registration number printed on receipts (BIN, VAT number, GSTIN)
 *
 * The settings are kept in store.metadata.kc_tax and pushed into Medusa's own tax engine (the default rate of
 * the tax region, and whether prices are tax-inclusive), so every cart and order works the tax out the same way
 * and stores it as order.tax_total.
 */
export type TaxSettings = { on: boolean; country: string; name: string; rate: number; included: boolean; number: string }
export const NO_TAX: TaxSettings = { on: false, country: "bd", name: "VAT", rate: 0, included: true, number: "" }

export async function getTax(container: MedusaContainer): Promise<TaxSettings> {
  const [store] = await container.resolve(Modules.STORE).listStores({}, { take: 1, select: ["id", "metadata"] })
  return { ...NO_TAX, ...((store?.metadata?.kc_tax as Partial<TaxSettings>) || {}) }
}

export async function saveTax(container: MedusaContainer, input: TaxSettings) {
  const stores = container.resolve(Modules.STORE)
  const [store] = await stores.listStores({}, { take: 1, select: ["id", "metadata"] })
  if (!store) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The store is not set up yet")
  const rate = input.on ? input.rate : 0

  // 1. the rate: the default rate of every tax region the shop sells in
  const tax = container.resolve(Modules.TAX)
  const regions = await tax.listTaxRegions({}, { take: 50 })
  if (!regions.length && rate > 0) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No tax region is set up for the shop's country. Run the store setup first.")
  for (const region of regions) {
    // ask for the default rate itself: it used to be looked for in the first 500 rates of the region, and a shop with a tax rate per product
    // (`setCategoryTax`) passes 500, so the default was "not found", a second one was made, and switching tax off left customers paying it
    const [current] = await tax.listTaxRates({ tax_region_id: region.id, is_default: true } as any, { take: 1 })
    if (current) await tax.updateTaxRates(current.id, { rate, name: input.name, code: input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-") })
    else if (rate > 0) await tax.createTaxRates({ tax_region_id: region.id, rate, name: input.name, code: input.name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), is_default: true } as any)
  }

  // 2. whether prices already contain it: Medusa keeps this per region and per currency
  const pricing = container.resolve(Modules.PRICING)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data: shopRegions } = await query.graph({ entity: "region", fields: ["id", "currency_code"] })
  const prefs = await pricing.listPricePreferences({}, { take: 200 })
  const wanted = [...new Set((shopRegions as any[]).flatMap((r) => [`region_id:${r.id}`, `currency_code:${r.currency_code}`]))]
  for (const key of wanted) {
    const [attribute, value] = key.split(":")
    const existing = prefs.find((p) => p.attribute === attribute && p.value === value)
    if (existing) await pricing.updatePricePreferences(existing.id, { is_tax_inclusive: input.included })
    else await pricing.createPricePreferences({ attribute, value, is_tax_inclusive: input.included } as any)
  }

  const kc_tax: TaxSettings = { on: input.on, country: input.country, name: input.name.trim() || "VAT", rate: input.rate, included: input.included, number: input.number.trim() }
  await saveStoreMeta(container, { kc_tax })
  return kc_tax
}

/* ---------- a different rate for one product ---------- */

// the code Medusa stores on a product's own rate, so it can be found again
const productCode = (productId: string) => `kc-product-${productId}`

/**
 * Some products are taxed differently from the rest: medicine at a lower rate, some goods not at all.
 * This gives one product its own rate (0 = no tax); null puts it back on the shop's rate.
 */
export async function setProductTax(container: MedusaContainer, productId: string, rate: number | null) {
  const tax = container.resolve(Modules.TAX)
  const regions = await tax.listTaxRegions({}, { take: 50 })
  if (!regions.length) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No tax region is set up for the shop's country")
  const settings = await getTax(container)
  for (const region of regions) {
    const [own] = await tax.listTaxRates({ tax_region_id: region.id, code: productCode(productId) }, { take: 1 })
    if (rate === null) { if (own) await tax.deleteTaxRates(own.id); continue }
    if (own) await tax.updateTaxRates(own.id, { rate })
    else await tax.createTaxRates({ tax_region_id: region.id, rate, name: settings.name, code: productCode(productId), is_default: false, rules: [{ reference: "product", reference_id: productId }] } as any)
  }
}

/** Products that have their own rate, with their names, for the Tax page. */
export async function listProductTax(container: MedusaContainer) {
  const tax = container.resolve(Modules.TAX)
  const [region] = await tax.listTaxRegions({}, { take: 1 })
  if (!region) return []
  const own = (await readRows((skip, take) => tax.listTaxRates({ tax_region_id: region.id }, { skip, take }))).filter((r) => r.code?.startsWith("kc-product-"))
  if (!own.length) return []
  const ids = own.map((r) => r.code!.slice("kc-product-".length))
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "product", fields: ["id", "title", "thumbnail"], filters: { id: ids } })
  const byId = new Map((data as any[]).map((p) => [p.id, p]))
  return own.map((r) => { const id = r.code!.slice("kc-product-".length); return { product_id: id, title: (byId.get(id)?.title || "A deleted product") as string, thumbnail: (byId.get(id)?.thumbnail || null) as string | null, rate: Number(r.rate) } })
    .sort((a, b) => a.title.localeCompare(b.title))
}

/**
 * The same rate for every product in a category in one go (medicine at a lower rate, say). null puts them all
 * back on the shop's rate. It sets each product's own rate as of now: a product added to the category later
 * starts on the shop's rate until this is run again.
 */
export async function setCategoryTax(container: MedusaContainer, categoryId: string, rate: number | null) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await graphAll(query, { entity: "product", fields: ["id"], filters: { categories: { id: [categoryId] } } as any })
  // ponytail: one product at a time; a category of a few hundred takes some seconds. Batch the tax rates if it grows.
  for (const p of data as any[]) await setProductTax(container, p.id, rate)
  return { products: (data as any[]).length }
}

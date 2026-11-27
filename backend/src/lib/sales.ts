import { bumpCatalogVersion } from "./catalog-cache"
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { salePrice } from "./finance"

/**
 * Automatic sales: a % or ৳ off that applies by itself, with no code, to the whole shop, one category or chosen
 * products, between two dates. Each one is a Medusa price list of type "sale", so the website, the bag, checkout and
 * the till all show the sale price with the regular price crossed out. Medusa charges the lowest price that applies,
 * so overlapping sales are safe. A kc sale is marked by metadata.kc_sale, which also keeps what it was set up as.
 *
 * The prices are worked out once, from the regular selling price at that moment (the imported sale price when a
 * product has one, else its base price). They do not follow later price changes: "Refresh prices" works them out
 * again, and setPrice() (Inventory) refreshes the sales that hold the product it changed.
 */
export type SaleSetup = { kind: "percentage" | "fixed"; amount: number; scope: "all" | "category" | "products"; ids: string[] }
export type SaleInput = Partial<SaleSetup> & { name?: string; starts_at?: string | null; ends_at?: string | null; on?: boolean }

const CURRENCY = "bdt"
const pricing = (c: MedusaContainer) => c.resolve(Modules.PRICING)

const live = (l: { status?: string; starts_at?: any; ends_at?: any }, now = Date.now()) =>
  l.status === "active" && (!l.starts_at || +new Date(l.starts_at) <= now) && (!l.ends_at || +new Date(l.ends_at) >= now)

/** The ids of every price list that is a kc automatic sale. */
export async function saleListIds(container: MedusaContainer) {
  const lists = await pricing(container).listPriceLists({}, { select: ["id", "metadata"], take: null as any })
  return new Set(lists.filter((l) => l.metadata?.kc_sale).map((l) => l.id))
}

/**
 * What each variant sells for today without any kc sale: the lowest whole-unit bdt price among its base price and
 * the other price lists that are on now. Keyed by variant id, with the price row it came from.
 */
export async function regularPrices(container: MedusaContainer, variantIds: string[]) {
  const out = new Map<string, { amount: number; id: string; price_list_id: string | null; price_set_id: string }>()
  if (!variantIds.length) return out
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "variant", fields: ["id", "price_set.id"], filters: { id: variantIds } })
  const variantOf = new Map((data as any[]).filter((v) => v.price_set?.id).map((v) => [v.price_set.id as string, v.id as string]))
  if (!variantOf.size) return out
  const [prices, lists] = await Promise.all([
    pricing(container).listPrices({ price_set_id: [...variantOf.keys()], currency_code: CURRENCY }, { select: ["id", "amount", "price_set_id", "price_list_id", "rules_count", "min_quantity"], take: null as any }),
    pricing(container).listPriceLists({}, { select: ["id", "status", "starts_at", "ends_at", "metadata"], take: null as any }),
  ])
  const usable = new Set(lists.filter((l) => !l.metadata?.kc_sale && live(l)).map((l) => l.id))
  // ponytail: only plain prices count (no region rules, no quantity tiers); the shop uses neither on products
  for (const p of prices as any[]) {
    if (Number(p.rules_count || 0) > 0 || Number(p.min_quantity || 0) > 1) continue
    if (p.price_list_id && !usable.has(p.price_list_id)) continue
    const v = variantOf.get(p.price_set_id)!
    const amount = Number(p.amount)
    if (!out.has(v) || amount < out.get(v)!.amount) out.set(v, { amount, id: p.id, price_list_id: p.price_list_id || null, price_set_id: p.price_set_id })
  }
  return out
}

/** The variants a sale covers. The category and product lists are read now, so a refresh picks up new products. */
async function variantsFor(container: MedusaContainer, setup: SaleSetup) {
  const products = container.resolve(Modules.PRODUCT)
  let productIds: string[] | undefined
  if (setup.scope === "category") productIds = (await products.listProducts({ categories: { id: setup.ids } } as any, { select: ["id"], take: null as any })).map((p) => p.id)
  if (setup.scope === "products") productIds = setup.ids
  if (productIds && !productIds.length) return []
  const variants = await products.listProductVariants(productIds ? { product_id: productIds } : {}, { select: ["id"], take: null as any })
  return variants.map((v) => v.id)
}

/** The sale's prices, worked out from today's regular prices. Products the sale would not lower are left out. */
async function pricesFor(container: MedusaContainer, setup: SaleSetup) {
  const regular = await regularPrices(container, await variantsFor(container, setup))
  return [...regular.values()].flatMap((r) => {
    const amount = salePrice(r.amount, setup.kind, setup.amount)
    return amount == null ? [] : [{ price_set_id: r.price_set_id, amount, currency_code: CURRENCY }]
  })
}

const statusOf = (l: { status?: string; starts_at?: any; ends_at?: any }, now = Date.now()) =>
  l.status !== "active" ? "off" : l.ends_at && +new Date(l.ends_at) < now ? "ended" : l.starts_at && +new Date(l.starts_at) > now ? "scheduled" : "live"

/** Every automatic sale, newest first, with its status and how many products it holds. */
export async function listSales(container: MedusaContainer) {
  const lists = (await pricing(container).listPriceLists({}, { select: ["id", "title", "status", "starts_at", "ends_at", "metadata", "created_at"], order: { created_at: "DESC" }, take: null as any }))
    .filter((l) => l.metadata?.kc_sale)
  const prices = lists.length ? await pricing(container).listPrices({ price_list_id: lists.map((l) => l.id) }, { select: ["id", "price_list_id"], take: null as any }) : []
  const productIds = lists.flatMap((l) => ((l.metadata!.kc_sale as SaleSetup).scope === "products" ? (l.metadata!.kc_sale as SaleSetup).ids : []))
  const titles = new Map(productIds.length ? (await container.resolve(Modules.PRODUCT).listProducts({ id: productIds }, { select: ["id", "title"], take: null as any })).map((p) => [p.id, p.title]) : [])
  return lists.map((l) => {
    const s = l.metadata!.kc_sale as SaleSetup
    return {
      id: l.id, name: l.title, ...s, starts_at: l.starts_at || null, ends_at: l.ends_at || null, on: l.status === "active", status: statusOf(l),
      products: (prices as any[]).filter((p) => p.price_list_id === l.id).length,
      product_titles: s.scope === "products" ? s.ids.map((id) => titles.get(id) || "A deleted product") : [],
    }
  })
}

async function getSale(container: MedusaContainer, id: string) {
  const sale = (await listSales(container)).find((s) => s.id === id)
  if (!sale) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Sale not found")
  return sale
}

export async function createSale(container: MedusaContainer, input: SaleInput & SaleSetup & { name: string }) {
  const setup: SaleSetup = { kind: input.kind, amount: input.amount, scope: input.scope, ids: input.scope === "all" ? [] : input.ids }
  const prices = await pricesFor(container, setup)
  if (!prices.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "No product would get cheaper with this sale")
  const [list] = await pricing(container).createPriceLists([{
    title: input.name, description: "Automatic sale (admin Discount codes page)", type: "sale", status: input.on === false ? "draft" : "active",
    starts_at: input.starts_at || null, ends_at: input.ends_at || null, metadata: { kc_sale: setup }, prices,
  }] as any)
  await bumpCatalogVersion("createSale")
  return getSale(container, list.id)
}

/** Changes a sale. A new amount or a new set of products works the prices out again; names, dates and on / off do not. */
export async function updateSale(container: MedusaContainer, id: string, input: SaleInput) {
  const before = await getSale(container, id)
  const setup: SaleSetup = { kind: input.kind ?? before.kind, amount: input.amount ?? before.amount, scope: input.scope ?? before.scope, ids: input.ids ?? before.ids }
  if (setup.scope === "all") setup.ids = []
  const start = input.starts_at !== undefined ? input.starts_at : before.starts_at
  const end = input.ends_at !== undefined ? input.ends_at : before.ends_at
  if (start && end && +new Date(end) <= +new Date(start)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The sale must end after it starts")
  if (setup.kind === "percentage" && setup.amount > 90) throw new MedusaError(MedusaError.Types.INVALID_DATA, "A sale of more than 90% is not allowed")
  await pricing(container).updatePriceLists([{
    id, metadata: { kc_sale: setup },
    ...(input.name !== undefined ? { title: input.name } : {}),
    ...(input.on !== undefined ? { status: input.on ? "active" : "draft" } : {}),
    ...(input.starts_at !== undefined ? { starts_at: input.starts_at || null } : {}),
    ...(input.ends_at !== undefined ? { ends_at: input.ends_at || null } : {}),
  }] as any)
  if (JSON.stringify(setup) !== JSON.stringify({ kind: before.kind, amount: before.amount, scope: before.scope, ids: before.ids })) await refreshSale(container, id)
  await bumpCatalogVersion("updateSale")
  return { before, after: await getSale(container, id) }
}

/** Works a sale's prices out again from today's regular prices (and today's products in its category). */
export async function refreshSale(container: MedusaContainer, id: string) {
  const [list] = await pricing(container).listPriceLists({ id: [id] }, { select: ["id", "metadata"] })
  if (!list?.metadata?.kc_sale) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Sale not found")
  const old = await pricing(container).listPrices({ price_list_id: [id] }, { select: ["id"], take: null as any })
  const prices = await pricesFor(container, list.metadata.kc_sale as SaleSetup)
  if (old.length) await pricing(container).removePrices(old.map((p) => p.id))
  if (prices.length) await pricing(container).addPriceListPrices([{ price_list_id: id, prices }] as any)
  await bumpCatalogVersion("refreshSale")
  return getSale(container, id)
}

/** Refreshes every sale that holds this variant, after its regular price changed. */
export async function refreshSalesFor(container: MedusaContainer, variantId: string) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({ entity: "variant", fields: ["id", "price_set.id"], filters: { id: variantId } })
  const setId = (data[0] as any)?.price_set?.id
  const ids = await saleListIds(container)
  if (!setId || !ids.size) return
  const held = await pricing(container).listPrices({ price_set_id: [setId], price_list_id: [...ids] }, { select: ["price_list_id"] })
  for (const listId of new Set(held.map((p: any) => p.price_list_id as string))) await refreshSale(container, listId)
}

export async function deleteSale(container: MedusaContainer, id: string) {
  const before = await getSale(container, id)
  await pricing(container).deletePriceLists([id])
  await bumpCatalogVersion("deleteSale")
  return before
}

/** One line for History. */
export const describeSale = (s: { kind: string; amount: number; scope: string; products: number; status: string }) =>
  `${s.kind === "fixed" ? `৳${s.amount}` : `${s.amount}%`} off ${s.scope === "all" ? "the whole shop" : s.scope === "category" ? "a category" : "chosen products"} (${s.products} products), ${s.status}`

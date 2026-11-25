import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { updateShippingOptionsWorkflow } from "@medusajs/medusa/core-flows"

/**
 * Free delivery, set by the owner in Settings > Store ("Delivery"), kept in store.metadata.kc_delivery:
 *   free_over  orders of at least this many taka (items, before delivery) ship free; 0 = no free delivery; null = the owner has not set it,
 *              so the server's FREE_DELIVERY_OVER setting (.env / Dokploy) is used. The amount is whole taka.
 * Saving it also rewrites the two shipping options' prices at once (`applyFreeDelivery`), so the checkout and the shop's texts change together
 * and nobody has to run `sync-settings`. The delivery fees themselves are not touched.
 */
export type DeliverySettings = { free_over: number | null }
export const DEFAULT_DELIVERY: DeliverySettings = { free_over: null }
export const MAX_FREE_OVER = 1_000_000

/** Whatever is stored (nothing, an old shape, a wrong type) becomes a complete, valid setting. Only a whole, non-negative number counts. */
export function normalizeDelivery(raw: unknown): DeliverySettings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {}
  const n = r.free_over
  return { free_over: typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= MAX_FREE_OVER ? n : null }
}

/** The amount the shop really uses: the owner's, else the server setting (`FREE_DELIVERY_OVER`), else none. */
export function effectiveFreeOver(stored: DeliverySettings, env: string | undefined): number {
  if (stored.free_over !== null) return stored.free_over
  const n = Number(env ?? 0)
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0
}

type ReadPrice = { amount: number | string; currency_code?: string | null; price_rules?: { attribute: string }[] | null }

/** The delivery fee an option charges today: its flat bdt price with no rule on it (the region copy and the free-delivery rule do not count). */
export function currentFee(prices: ReadPrice[] | undefined, fallback: number): number {
  const flat = (prices ?? []).find((p) => (p.currency_code ?? "bdt") === "bdt" && !(p.price_rules ?? []).length)
  const n = flat === undefined ? NaN : Number(flat.amount)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

/** The full price list of one shipping option: the fee (for bdt and for the region) and, when free delivery is on, a ৳0 price from the threshold up. */
export function shippingPrices(fee: number, regionId: string, threshold: number) {
  const prices: any[] = [
    { currency_code: "bdt", amount: fee },
    { region_id: regionId, amount: fee },
  ]
  if (threshold > 0) prices.push({ currency_code: "bdt", amount: 0, rules: [{ attribute: "item_total", operator: "gte", value: threshold }] })
  return prices
}

const OPTIONS = ["Inside Dhaka", "Outside Dhaka"]
const DEFAULT_FEE: Record<string, number> = { "Inside Dhaka": 70, "Outside Dhaka": 130 }

/**
 * Writes the free-delivery rule onto "Inside Dhaka" and "Outside Dhaka". Fees stay as they are on each option (so a fee changed in Medusa's
 * own screens is kept) unless `fees` names them (`sync-settings` passes the .env fees). Throws if the Bangladesh region does not exist.
 */
export async function applyFreeDelivery(container: MedusaContainer, threshold: number, fees: Record<string, number> = {}) {
  const [region] = await container.resolve(Modules.REGION).listRegions({ name: "Bangladesh" })
  if (!region) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The Bangladesh region is not set up yet")
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "prices.amount", "prices.currency_code", "prices.price_rules.attribute"],
    filters: { name: OPTIONS },
  })
  for (const o of data as { id: string; name: string; prices?: ReadPrice[] }[]) {
    const fee = fees[o.name] ?? currentFee(o.prices, DEFAULT_FEE[o.name])
    await updateShippingOptionsWorkflow(container).run({ input: [{ id: o.id, prices: shippingPrices(fee, region.id, threshold) }] })
  }
}

async function theStore(container: MedusaContainer) {
  const stores = container.resolve(Modules.STORE)
  const [store] = await stores.listStores({}, { take: 1, select: ["id", "metadata"] })
  return { stores, store }
}

export async function getDelivery(container: MedusaContainer): Promise<DeliverySettings> {
  const { store } = await theStore(container)
  return normalizeDelivery(store?.metadata?.kc_delivery)
}

/** What the shop uses right now (the owner's amount, else the server setting). */
export async function freeDeliveryOver(container: MedusaContainer): Promise<number> {
  return effectiveFreeOver(await getDelivery(container), process.env.FREE_DELIVERY_OVER)
}

/** Saves the owner's amount and puts it on the shipping options first, so a failure there leaves the old setting in place. */
export async function saveFreeOver(container: MedusaContainer, freeOver: number): Promise<DeliverySettings> {
  const { stores, store } = await theStore(container)
  if (!store) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The store is not set up yet")
  const next = normalizeDelivery({ free_over: freeOver })
  if (next.free_over === null) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Free delivery must be a whole number of taka, 0 or more")
  await applyFreeDelivery(container, next.free_over)
  await stores.updateStores(store.id, { metadata: { ...(store.metadata || {}), kc_delivery: next } })
  return next
}

import { MedusaContainer } from "@medusajs/framework/types"
import { saveStoreMeta } from "./store-meta"
import { withKeyLock } from "./key-lock"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { updateShippingOptionsWorkflow } from "@medusajs/medusa/core-flows"

/**
 * Delivery charges and free delivery, set by the owner in the admin (Shop settings > Delivery charge), kept in store.metadata.kc_delivery:
 *   inside_fee, outside_fee  whole taka for "Inside Dhaka" and "Outside Dhaka"; null = the owner has not set it
 *   free_over                orders of at least this many taka (items, before delivery) ship free; 0 = no free delivery; null = the owner
 *                            has not set it, so the server's FREE_DELIVERY_OVER setting (.env / Dokploy) is used
 * **What the checkout charges is the price on the two shipping options**, so saving rewrites those at once and everything the shop prints
 * is read back from them (`shippingFees`), never from this record: the printed charge cannot differ from the charged one.
 * `sync-settings` writes the owner's fees when there are some, else the .env ones.
 */
export type DeliverySettings = { free_over: number | null; inside_fee: number | null; outside_fee: number | null }
export const DEFAULT_DELIVERY: DeliverySettings = { free_over: null, inside_fee: null, outside_fee: null }
export const MAX_FREE_OVER = 1_000_000
export const MAX_FEE = 10_000

const whole = (n: unknown, max: number) => (typeof n === "number" && Number.isInteger(n) && n >= 0 && n <= max ? n : null)

/** Whatever is stored (nothing, an old shape, a wrong type) becomes a complete, valid setting. Only a whole, non-negative number counts. */
export function normalizeDelivery(raw: unknown): DeliverySettings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {}
  return { free_over: whole(r.free_over, MAX_FREE_OVER), inside_fee: whole(r.inside_fee, MAX_FEE), outside_fee: whole(r.outside_fee, MAX_FEE) }
}

/** The amount the shop really uses: the owner's, else the server setting (`FREE_DELIVERY_OVER`), else none. */
export function effectiveFreeOver(stored: Pick<DeliverySettings, "free_over">, env: string | undefined): number {
  if (stored.free_over !== null) return stored.free_over
  const n = Number(env ?? 0)
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0
}

type ReadPrice = { amount: number | string; currency_code?: string | null; price_rules?: { attribute: string }[] | null }
export type Fees = { inside_fee: number; outside_fee: number }

/**
 * The delivery fee an option charges today: the price for the shop's region if it has one (it wins at checkout), else the flat bdt price.
 * A price with any other rule on it (the free-delivery one) does not count.
 */
export function currentFee(prices: ReadPrice[] | undefined, fallback: number): number {
  const bdt = (prices ?? []).filter((p) => (p.currency_code ?? "bdt") === "bdt")
  const rules = (p: ReadPrice) => (p.price_rules ?? []).map((r) => r.attribute)
  const found = bdt.find((p) => rules(p).length === 1 && rules(p)[0] === "region_id") ?? bdt.find((p) => !rules(p).length)
  const n = found === undefined ? NaN : Number(found.amount)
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

const OPTION = { inside_fee: "Inside Dhaka", outside_fee: "Outside Dhaka" } as const
const OPTIONS: string[] = [OPTION.inside_fee, OPTION.outside_fee]

/** The .env fee, used until the options exist or the owner types one. */
export const envFee = (name: string, env: NodeJS.ProcessEnv = process.env): number => {
  const [value, fallback] = name === OPTION.inside_fee ? [env.INSIDE_DHAKA_FEE, 70] : [env.OUTSIDE_DHAKA_FEE, 130]
  const n = Number(value || fallback)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

type Option = { id: string; name: string; prices?: ReadPrice[] }
async function shippingOptions(container: MedusaContainer): Promise<Option[]> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "prices.amount", "prices.currency_code", "prices.price_rules.attribute"],
    filters: { name: OPTIONS },
  })
  return data as Option[]
}

/** What the checkout charges right now, read from the two shipping options. */
export async function shippingFees(container: MedusaContainer): Promise<Fees> {
  const options = await shippingOptions(container)
  const fee = (name: string) => currentFee(options.find((o) => o.name === name)?.prices, envFee(name))
  return { inside_fee: fee(OPTION.inside_fee), outside_fee: fee(OPTION.outside_fee) }
}

/**
 * Writes the free-delivery rule (and any fee given) onto "Inside Dhaka" and "Outside Dhaka". A fee not given stays as it is on the option, so
 * one changed in Medusa's own screens is kept. Throws if the Bangladesh region is missing, or an option whose fee was given.
 */
export async function applyFreeDelivery(container: MedusaContainer, threshold: number, fees: Record<string, number> = {}) {
  const [region] = await container.resolve(Modules.REGION).listRegions({ name: "Bangladesh" })
  if (!region) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The Bangladesh region is not set up yet")
  const options = await shippingOptions(container)
  const missing = Object.keys(fees).filter((name) => !options.some((o) => o.name === name))
  if (missing.length) throw new MedusaError(MedusaError.Types.NOT_FOUND, `No delivery option called "${missing.join('", "')}"`)
  for (const o of options) {
    const fee = fees[o.name] ?? currentFee(o.prices, envFee(o.name))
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

/** What the shop uses right now: the charges on the shipping options, and the free-delivery amount (the owner's, else the server setting). */
export async function liveDelivery(container: MedusaContainer): Promise<Fees & { free_over: number }> {
  const [fees, stored] = await Promise.all([shippingFees(container), getDelivery(container)])
  return { ...fees, free_over: effectiveFreeOver(stored, process.env.FREE_DELIVERY_OVER) }
}

/**
 * Saves what the owner changed (any of the three). The shipping options are written first, so a failure there leaves the old setting in place.
 * One save at a time: two would each rewrite both options from what they read before.
 */
export async function saveDelivery(container: MedusaContainer, change: Partial<Record<keyof DeliverySettings, number>>): Promise<DeliverySettings> {
  return withKeyLock("kc-delivery", async () => {
    const { store } = await theStore(container)
    if (!store) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The store is not set up yet")
    const clean = normalizeDelivery(change)
    const keys = (Object.keys(change) as (keyof DeliverySettings)[]).filter((k) => change[k] !== undefined)
    if (!keys.length || keys.some((k) => clean[k] === null)) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Delivery amounts must be whole taka, 0 or more")
    const next = { ...normalizeDelivery(store.metadata?.kc_delivery), ...Object.fromEntries(keys.map((k) => [k, clean[k]])) } as DeliverySettings
    const fees: Record<string, number> = {}
    if (clean.inside_fee !== null) fees[OPTION.inside_fee] = clean.inside_fee
    if (clean.outside_fee !== null) fees[OPTION.outside_fee] = clean.outside_fee
    await applyFreeDelivery(container, effectiveFreeOver(next, process.env.FREE_DELIVERY_OVER), fees)
    await saveStoreMeta(container, { kc_delivery: next })
    return next
  })
}

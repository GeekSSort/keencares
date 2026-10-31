import { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { normalizeBdPhone } from "./phone"

/**
 * Rules the owner sets once, in Settings > Store ("Shop rules"), kept in store.metadata.kc_rules:
 *   cashier_discount_max  the most a cashier login may take off a sale, as a percent of it; null = no limit
 *   owner_phone           gets a short SMS with the day's sales, profit and cash difference when the day is closed
 */
export type ShopRules = { cashier_discount_max: number | null; owner_phone: string }
const NONE: ShopRules = { cashier_discount_max: null, owner_phone: "" }

export async function getRules(container: MedusaContainer): Promise<ShopRules> {
  const [store] = await container.resolve(Modules.STORE).listStores({}, { take: 1, select: ["id", "metadata"] })
  return { ...NONE, ...((store?.metadata?.kc_rules as Partial<ShopRules>) || {}) }
}

export async function saveRules(container: MedusaContainer, input: { cashier_discount_max: number | null; owner_phone?: string | null }) {
  const stores = container.resolve(Modules.STORE)
  const [store] = await stores.listStores({}, { take: 1, select: ["id", "metadata"] })
  if (!store) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The store is not set up yet")
  const phone = input.owner_phone ? normalizeBdPhone(input.owner_phone) : ""
  if (input.owner_phone && !phone) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That mobile number is not valid (01XXXXXXXXX)")
  const kc_rules: ShopRules = { cashier_discount_max: input.cashier_discount_max, owner_phone: phone || "" }
  await stores.updateStores(store.id, { metadata: { ...(store.metadata || {}), kc_rules } })
  return kc_rules
}

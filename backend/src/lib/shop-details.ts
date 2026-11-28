import { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { saveStoreMeta } from "./store-meta"

/**
 * The shop's contact details and footer words, kept in store.metadata.kc_shop_details (admin: Shop settings).
 * **An empty value means "use what the shop already shows"** (built into the storefront, or set in the server's environment), so
 * nothing has to be filled in. The number is the length each box allows.
 */
export const SHOP_DETAIL_FIELDS = {
  phone: 20, alt_phone: 20, whatsapp: 20, email: 100,
  hours_en: 80, hours_bn: 80,
  address: 200, area_en: 60, area_bn: 60, map_url: 300,
  facebook: 300, instagram: 300, youtube: 300, tiktok: 300,
  tagline_en: 80, tagline_bn: 80, about_en: 300, about_bn: 300,
} as const
export type ShopDetailKey = keyof typeof SHOP_DETAIL_FIELDS
export type ShopDetails = Record<ShopDetailKey, string>

const PHONE = /^\+?[0-9][0-9 ()-]{5,19}$/
const EMAIL = /^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/
// the shop puts these in links, so only a web address (never javascript: or a half-typed one)
const WEB = /^https:\/\/[^\s"'<>]+\.[^\s"'<>]+$/
const RULES: Partial<Record<ShopDetailKey, RegExp>> = { phone: PHONE, alt_phone: PHONE, whatsapp: PHONE, email: EMAIL, map_url: WEB, facebook: WEB, instagram: WEB, youtube: WEB, tiktok: WEB }
const LINKS = (Object.keys(RULES) as ShopDetailKey[]).filter((k) => RULES[k] === WEB)

const KEYS = Object.keys(SHOP_DETAIL_FIELDS) as ShopDetailKey[]
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "")
/** A link is often pasted as "facebook.com/page", "http://…" or "Https://…" (a phone keyboard's capital): make it https. Anything with another scheme is left to be refused. */
const webAddress = (v: string) => (/^https?:\/\//i.test(v) ? v.replace(/^https?:\/\//i, "https://") : /^[^\s:/?#]+\.[a-z]{2,}([/?#]\S*)?$/i.test(v) ? `https://${v}` : v)
/** Digits typed on a Bangla keyboard are the same number. */
const asciiDigits = (v: string) => v.replace(/[০-৯]/g, (c) => String("০১২৩৪৫৬৭৮৯".indexOf(c)))
const value = (k: ShopDetailKey, v: unknown) => {
  const text = clean(v, SHOP_DETAIL_FIELDS[k])
  if (RULES[k] === PHONE) return asciiDigits(text)
  return LINKS.includes(k) ? webAddress(text).slice(0, SHOP_DETAIL_FIELDS[k]) : text
}

/** The boxes that were filled in with something the shop cannot use. */
export function shopDetailProblems(input: Partial<Record<string, unknown>>): ShopDetailKey[] {
  return KEYS.filter((k) => {
    const v = value(k, input[k])
    return !!v && !!RULES[k] && !RULES[k]!.test(v)
  })
}

/** Whatever is stored becomes a complete set of strings; a value that breaks its rule counts as not given. */
export function normalizeShopDetails(raw: unknown): ShopDetails {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {}
  const bad = new Set(shopDetailProblems(r))
  return Object.fromEntries(KEYS.map((k) => [k, bad.has(k) ? "" : value(k, r[k])])) as ShopDetails
}

export async function getShopDetails(container: MedusaContainer): Promise<ShopDetails> {
  const [store] = await container.resolve(Modules.STORE).listStores({}, { take: 1, select: ["id", "metadata"] })
  return normalizeShopDetails(store?.metadata?.kc_shop_details)
}

export async function saveShopDetails(container: MedusaContainer, input: Partial<ShopDetails>): Promise<ShopDetails> {
  const problems = shopDetailProblems(input)
  if (problems.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, `Please check: ${problems.join(", ")}. Phone numbers are digits, links start with https://`)
  const next = normalizeShopDetails({ ...(await getShopDetails(container)), ...input })
  await saveStoreMeta(container, { kc_shop_details: next })
  return next
}

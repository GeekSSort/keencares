import { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"

/**
 * What the shop window shows, set by the owner in Settings > Store ("Display"), kept in store.metadata.kc_display:
 *   discount_pill  draw the round "% Off" sticker over a product's picture (on a product card, on the product page's photo, on the phone
 *                  home page's deal photo). OFF unless the owner turns it on. The prices (the new price and the crossed-out old one), the
 *                  sales and the discount codes are never touched, and neither are the "up to N% off" banners: only that sticker.
 *   hero_image     the picture of the home page's first slide (the category slides keep theirs on the category, `metadata.kc_hero_image`).
 *                  An address ("" = none: the slide then draws its products on the circle itself).
 */
export type DisplaySettings = { discount_pill: boolean; hero_image: string }
export const DEFAULT_DISPLAY: DisplaySettings = { discount_pill: false, hero_image: "" }

/** Whatever is stored (nothing, an old shape, a wrong type) becomes a complete, valid setting; only an explicit `true` turns the pill on. */
export function normalizeDisplay(raw: unknown): DisplaySettings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {}
  return { discount_pill: r.discount_pill === true, hero_image: typeof r.hero_image === "string" ? r.hero_image.trim().slice(0, 1000) : "" }
}

export async function getDisplay(container: MedusaContainer): Promise<DisplaySettings> {
  const [store] = await container.resolve(Modules.STORE).listStores({}, { take: 1, select: ["id", "metadata"] })
  return normalizeDisplay(store?.metadata?.kc_display)
}

export async function saveDisplay(container: MedusaContainer, input: Partial<DisplaySettings>): Promise<DisplaySettings> {
  const stores = container.resolve(Modules.STORE)
  const [store] = await stores.listStores({}, { take: 1, select: ["id", "metadata"] })
  if (!store) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The store is not set up yet")
  const next = normalizeDisplay({ ...normalizeDisplay(store.metadata?.kc_display), ...input })
  await stores.updateStores(store.id, { metadata: { ...(store.metadata || {}), kc_display: next } })
  return next
}

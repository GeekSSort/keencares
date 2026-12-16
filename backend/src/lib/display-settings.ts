import { MedusaContainer } from "@medusajs/framework/types"
import { saveStoreMeta } from "./store-meta"
import { MedusaError, Modules } from "@medusajs/framework/utils"

/**
 * What the shop window shows, set by the owner in Settings > Store ("Display"), kept in store.metadata.kc_display:
 *   discount_pill  draw the round "% Off" sticker over a product's picture (on a product card, on the product page's photo, on the phone
 *                  home page's deal photo). OFF unless the owner turns it on. The prices (the new price and the crossed-out old one), the
 *                  sales and the discount codes are never touched, and neither are the "up to N% off" banners: only that sticker.
 *   hero_image     the picture of the home page's first slide (the category slides keep theirs on the category, `metadata.kc_hero_image`).
 *                  An address ("" = none: the slide then draws its products on the circle itself).
 *   photo_mark     draw the small KeenCares logo in the bottom-left corner of a product's picture (product cards, category pages, the
 *                  product page's photo, ad pages). ON unless the owner turns it off (16 Dec 2026, the owner's request). It is drawn by the
 *                  website over the picture: the uploaded files are never changed, so Google Shopping and Facebook catalogues still get
 *                  clean pictures (both refuse logos on a product's main image).
 */
export type DisplaySettings = { discount_pill: boolean; hero_image: string; photo_mark: boolean }
export const DEFAULT_DISPLAY: DisplaySettings = { discount_pill: false, hero_image: "", photo_mark: true }

/** Whatever is stored (nothing, an old shape, a wrong type) becomes a complete, valid setting; only an explicit `true` turns the pill on, only an explicit `false` turns the logo off. */
export function normalizeDisplay(raw: unknown): DisplaySettings {
  const r = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {}
  return {
    discount_pill: r.discount_pill === true,
    hero_image: typeof r.hero_image === "string" ? r.hero_image.trim().slice(0, 1000) : "",
    photo_mark: r.photo_mark !== false,
  }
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
  await saveStoreMeta(container, { kc_display: next })
  return next
}

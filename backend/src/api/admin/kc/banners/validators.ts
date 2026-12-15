import { z } from "@medusajs/framework/zod"

/**
 * Where a banner goes. The `after_*` slots are home page sections (a banner follows the named section; there is no slot above the
 * hero). The rest are layouts: `strip` (thin, 1600x160), `deals` and `offers` (4 squares, 800x800), `brands` (wide posters, 1200x520),
 * `concerns` (squares, 600x600), `app` (the phone app's own slider, 800x400), `pill` (a text pill in the menu: the title is its
 * text, the link its target, no picture) and `slide` (an extra slide in the home page's big slider: the title is its headline, with a
 * picture 1040x1008, an optional button label and the link as the button's target) and `hero` (finished wide pictures, 1600x600, that
 * replace the whole big slider; the link is where a tap on the picture goes, with an optional phone picture 800x400).
 */
export const BANNER_SLOTS = [
  "after_hero", "after_best_sellers", "after_why", "after_categories", "after_reviews", "after_trending", "after_shelves",
  "after_order_story", "after_new_arrivals", "after_faq", "after_blog",
  "strip", "deals", "brands", "offers", "concerns", "app", "pill", "slide", "hero",
] as const

const BannerFields = z.object({
  title: z.string().min(1),
  // a pill has no picture; every other place needs one (checked below), and it is stored as "" for a pill
  image: z.string().optional(),
  image_mobile: z.string().nullish(),
  link: z.string().nullish(),
  // only a big-slider slide uses it: the words on its button
  button_label: z.string().max(40).nullish(),
  placement: z.enum(BANNER_SLOTS).optional(),
  active: z.boolean().optional(),
  starts_at: z.string().nullish(),
  ends_at: z.string().nullish(),
  rank: z.number().int().optional(),
})
export const BannerBody = BannerFields.refine((b) => b.placement === "pill" || !!b.image?.trim(), { message: "A picture is required", path: ["image"] })
export type BannerBodyType = z.infer<typeof BannerBody>

export const BannerUpdateBody = BannerFields.partial()
export type BannerUpdateBodyType = z.infer<typeof BannerUpdateBody>

/** Dates arrive as ISO strings (or empty to clear); the link is trimmed and an empty one stored as null. */
export const bannerFields = (b: BannerUpdateBodyType) => ({
  ...b,
  ...(b.placement === "pill" && b.image === undefined ? { image: "" } : {}),
  ...(b.link !== undefined ? { link: b.link?.trim() || null } : {}),
  ...(b.button_label !== undefined ? { button_label: b.button_label?.trim() || null } : {}),
  ...(b.image_mobile !== undefined ? { image_mobile: b.image_mobile || null } : {}),
  ...(b.starts_at !== undefined ? { starts_at: b.starts_at ? new Date(b.starts_at) : null } : {}),
  ...(b.ends_at !== undefined ? { ends_at: b.ends_at ? new Date(b.ends_at) : null } : {}),
})

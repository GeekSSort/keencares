import { z } from "@medusajs/framework/zod"

/** Home page slots, top to bottom. A banner goes after the named section; there is no slot above the hero. */
export const BANNER_SLOTS = [
  "after_hero", "after_best_sellers", "after_categories", "after_trending", "after_shelves", "after_new_arrivals",
  "after_videos", "after_reviews", "after_order_story", "after_why", "after_blog",
] as const

export const BannerBody = z.object({
  title: z.string().min(1),
  image: z.string().min(1),
  image_mobile: z.string().nullish(),
  link: z.string().nullish(),
  placement: z.enum(BANNER_SLOTS).optional(),
  active: z.boolean().optional(),
  starts_at: z.string().nullish(),
  ends_at: z.string().nullish(),
  rank: z.number().int().optional(),
})
export type BannerBodyType = z.infer<typeof BannerBody>

export const BannerUpdateBody = BannerBody.partial()
export type BannerUpdateBodyType = z.infer<typeof BannerUpdateBody>

/** Dates arrive as ISO strings (or empty to clear); the link is trimmed and an empty one stored as null. */
export const bannerFields = (b: BannerUpdateBodyType) => ({
  ...b,
  ...(b.link !== undefined ? { link: b.link?.trim() || null } : {}),
  ...(b.image_mobile !== undefined ? { image_mobile: b.image_mobile || null } : {}),
  ...(b.starts_at !== undefined ? { starts_at: b.starts_at ? new Date(b.starts_at) : null } : {}),
  ...(b.ends_at !== undefined ? { ends_at: b.ends_at ? new Date(b.ends_at) : null } : {}),
})

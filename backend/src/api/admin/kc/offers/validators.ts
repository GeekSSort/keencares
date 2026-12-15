import { z } from "@medusajs/framework/zod"

const Fields = z.object({
  title: z.string().trim().min(1).max(80),
  // the end of the address; made from the title when not given (lib/offers.ts)
  handle: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use small letters, numbers and dashes").max(80).optional(),
  intro: z.string().max(400).nullish(),
  image: z.string().nullish(),
  product_ids: z.array(z.string().min(1)).max(300).optional(),
  category_id: z.string().nullish(),
  in_menu: z.boolean().optional(),
  active: z.boolean().optional(),
  starts_at: z.string().nullish(),
  ends_at: z.string().nullish(),
})
export const OfferBody = Fields
export type OfferBodyType = z.infer<typeof OfferBody>
export const OfferUpdateBody = Fields.partial()
export type OfferUpdateBodyType = z.infer<typeof OfferUpdateBody>

/** Dates arrive as ISO strings (empty clears them); empty texts are stored as null. */
export const offerFields = (b: OfferUpdateBodyType) => ({
  ...b,
  ...(b.intro !== undefined ? { intro: b.intro?.trim() || null } : {}),
  ...(b.image !== undefined ? { image: b.image || null } : {}),
  ...(b.category_id !== undefined ? { category_id: b.category_id || null } : {}),
  ...(b.starts_at !== undefined ? { starts_at: b.starts_at ? new Date(b.starts_at) : null } : {}),
  ...(b.ends_at !== undefined ? { ends_at: b.ends_at ? new Date(b.ends_at) : null } : {}),
})

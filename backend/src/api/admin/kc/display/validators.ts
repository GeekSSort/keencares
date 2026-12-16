import { z } from "@medusajs/framework/zod"

// every field is optional: a call changes only what it sends
export const DisplayBody = z.object({
  // draw the round "% Off" sticker over product pictures
  discount_pill: z.boolean().optional(),
  // the picture of the home page's first slide ("" removes it)
  hero_image: z.string().max(1000).optional(),
  // draw the small KeenCares logo in a corner of product pictures
  photo_mark: z.boolean().optional(),
})
export type DisplayBodyType = z.infer<typeof DisplayBody>

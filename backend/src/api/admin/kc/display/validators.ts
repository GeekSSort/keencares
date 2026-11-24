import { z } from "@medusajs/framework/zod"

export const DisplayBody = z.object({
  // draw the round "% Off" sticker over product pictures
  discount_pill: z.boolean(),
})
export type DisplayBodyType = z.infer<typeof DisplayBody>

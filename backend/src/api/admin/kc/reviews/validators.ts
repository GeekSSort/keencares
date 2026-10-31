import { z } from "@medusajs/framework/zod"

// Approve / hide a review, or post the shop's reply (null clears it). The review text itself is never edited.
export const ReviewModerationBody = z.object({
  status: z.enum(["pending", "published", "hidden"]).optional(),
  reply: z.string().max(1000).nullish(),
})
export type ReviewModerationBodyType = z.infer<typeof ReviewModerationBody>

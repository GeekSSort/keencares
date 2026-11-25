import { z } from "@medusajs/framework/zod"

// whole taka; 0 turns free delivery off
export const DeliveryBody = z.object({
  free_over: z.number().int().min(0).max(1000000),
})
export type DeliveryBodyType = z.infer<typeof DeliveryBody>

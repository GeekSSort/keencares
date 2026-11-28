import { z } from "@medusajs/framework/zod"
import { MAX_FEE, MAX_FREE_OVER } from "../../../../lib/delivery-settings"

// whole taka; a call changes only what it sends. free_over 0 turns free delivery off
const fee = z.number().int().min(0).max(MAX_FEE).optional()
export const DeliveryBody = z.object({
  free_over: z.number().int().min(0).max(MAX_FREE_OVER).optional(),
  inside_fee: fee,
  outside_fee: fee,
})
export type DeliveryBodyType = z.infer<typeof DeliveryBody>

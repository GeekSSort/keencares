import { z } from "@medusajs/framework/zod"
import { WRITEOFF_REASONS } from "../../../../lib/writeoffs"

export const WriteOffBody = z.object({
  variant_id: z.string().min(1),
  quantity: z.number().int().min(1, "How many pieces?").max(100000),
  reason: z.enum(WRITEOFF_REASONS),
  note: z.string().trim().max(200).nullish(),
  request_key: z.string().max(80).optional(),
})
export type WriteOffBodyType = z.infer<typeof WriteOffBody>

import { z } from "@medusajs/framework/zod"

// a blank token keeps the saved one; rate = taka per 1 unit of the ad account's currency (null = none); clear forgets everything saved
export const MetaBody = z.object({
  token: z.string().max(1000).optional(),
  account: z.string().max(40).optional(),
  rate: z.number().positive().max(10000).nullable().optional(),
  clear: z.boolean().optional(),
})
export type MetaBodyType = z.infer<typeof MetaBody>

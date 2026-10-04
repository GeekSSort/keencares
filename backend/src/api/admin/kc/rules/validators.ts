import { z } from "@medusajs/framework/zod"

export const RulesBody = z.object({
  // percent of the sale a cashier may take off; null = no limit
  cashier_discount_max: z.number().int("Use a whole percent").min(0).max(100).nullable(),
  owner_phone: z.string().trim().max(20).nullish(),
})
export type RulesBodyType = z.infer<typeof RulesBody>

import { z } from "@medusajs/framework/zod"

export const LoyaltyBody = z.object({
  on: z.boolean(),
  // spend this many taka to earn one point
  earn_per_taka: z.number().int("Use whole taka").min(1).max(100000),
  // what one point is worth when redeemed, in whole taka
  point_taka: z.number().int("Use whole taka").min(1).max(1000),
  // the smallest balance that can be redeemed
  min_redeem: z.number().int("Use whole points").min(0).max(1000000),
  // YYYY-MM-DD: orders delivered before this day earn nothing
  since: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the form YYYY-MM-DD"),
})
export type LoyaltyBodyType = z.infer<typeof LoyaltyBody>

export const LoyaltyAdjustBody = z.object({
  phone: z.string().trim().min(10).max(20),
  // signed: positive adds points, negative takes them off
  points: z.number().int("Use whole points").min(-1000000).max(1000000).refine((n) => n !== 0, "Say how many points to add or take off"),
  note: z.string().trim().max(300),
})
export type LoyaltyAdjustBodyType = z.infer<typeof LoyaltyAdjustBody>

export const CounterLoyaltyBody = z.object({
  phone: z.string().trim().min(10).max(20),
})
export type CounterLoyaltyBodyType = z.infer<typeof CounterLoyaltyBody>

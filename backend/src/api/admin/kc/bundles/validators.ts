import { z } from "@medusajs/framework/zod"

export const BundleBody = z.object({
  title: z.string().trim().min(2).max(120),
  handle: z.string().trim().max(120).optional(),
  description: z.string().max(1000).nullable().optional(),
  image: z.string().max(500).nullable().optional(),
  badge: z.string().max(40).nullable().optional(),
  theme: z.enum(["green", "lime", "rose", "sky", "sun", "cobalt", "ink"]).optional(),
  items: z
    .array(z.object({ product_id: z.string(), variant_id: z.string(), quantity: z.coerce.number().int().min(1).max(20) }))
    .min(2, "Pick at least 2 products")
    .max(8),
  discount_type: z.enum(["percent", "fixed_price"]),
  discount_value: z.coerce.number().positive(),
  active: z.boolean().optional(),
  rank: z.coerce.number().int().optional(),
  starts_at: z.string().nullable().optional(),
  ends_at: z.string().nullable().optional(),
})
export type BundleBodyType = z.infer<typeof BundleBody>

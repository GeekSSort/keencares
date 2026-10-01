import { z } from "@medusajs/framework/zod"

export const ReviewBody = z.object({
  product_id: z.string().min(1),
  name: z.string().trim().min(2).max(60),
  phone: z.string().trim().min(10).max(20),
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional().nullable(),
  body: z.string().trim().min(10, "Please write at least a sentence").max(2000),
  images: z.array(z.string().url().max(500)).max(4).optional(),
})
export type ReviewBodyType = z.infer<typeof ReviewBody>

export const StockAlertBody = z.object({
  product_id: z.string().min(1),
  variant_id: z.string().optional().nullable(),
  phone: z.string().trim().min(10).max(20),
})
export type StockAlertBodyType = z.infer<typeof StockAlertBody>

import { z } from "@medusajs/framework/zod"

export const QuickProductBody = z.object({
  title: z.string().trim().min(2, "Enter the product's name").max(200),
  price: z.number().int("Use whole taka").min(1, "Enter the selling price").max(10000000),
  cost: z.number().min(0).max(10000000).nullish(),
  quantity: z.number().int().min(0).max(100000).nullish(),
  barcode: z.string().trim().min(4).max(64).nullish(),
  category_id: z.string().min(1).nullish(),
  image: z.string().min(1).max(2000).nullish(),
  expiry: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).nullish(),
})
export type QuickProductBodyType = z.infer<typeof QuickProductBody>

export const QuickProductEditBody = z.object({
  title: z.string().trim().min(2, "Enter the product's name").max(200),
  category_id: z.string().min(1).nullish(),
  image: z.string().min(1).max(2000).nullish(),
  barcode: z.string().trim().min(4).max(64).nullish(),
})
export type QuickProductEditBodyType = z.infer<typeof QuickProductEditBody>

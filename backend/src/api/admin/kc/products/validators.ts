import { z } from "@medusajs/framework/zod"

export const QuickProductBody = z.object({
  // the admin form sends this: a new product with no photo stays off the website until one is added (it sells at the till at once)
  hide_without_photo: z.boolean().optional(),
  title: z.string().trim().min(2, "Enter the product's name").max(200),
  price: z.number().int("Use whole taka").min(1, "Enter the selling price").max(10000000),
  cost: z.number().min(0).max(10000000).nullish(),
  quantity: z.number().int().min(0).max(100000).nullish(),
  barcode: z.string().trim().min(4).max(64).nullish(),
  category_id: z.string().min(1).nullish(),
  image: z.string().min(1).max(2000).nullish(),
  images: z.array(z.string().min(1).max(2000)).max(8).nullish(),
  collection_id: z.string().min(1).nullish(),
  mrp: z.number().int().min(1).max(10000000).nullish(),
  description: z.string().max(20000).nullish(),
  details: z.object({
    highlights: z.string().max(4000).nullish(),
    how: z.string().max(4000).nullish(),
    ingredients: z.string().max(4000).nullish(),
    warnings: z.string().max(4000).nullish(), who: z.string().max(4000).nullish(),
    origin: z.string().max(120).nullish(),
    importer: z.string().max(200).nullish(),
    net_qty: z.string().max(120).nullish(),
    batch: z.string().max(120).nullish(),
  }).nullish(),
  expiry: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).nullish(),
})
export type QuickProductBodyType = z.infer<typeof QuickProductBody>

export const QuickProductEditBody = z.object({
  title: z.string().trim().min(2, "Enter the product's name").max(200),
  category_id: z.string().min(1).nullish(),
  image: z.string().min(1).max(2000).nullish(),
  barcode: z.string().trim().min(4).max(64).nullish(),
  images: z.array(z.string().min(1).max(2000)).max(8).nullish(),
  collection_id: z.string().min(1).nullish(),
  mrp: z.number().int().min(1).max(10_000_000).nullish(),
  description: z.string().max(20000).nullish(),
  details: z.object({
    highlights: z.string().max(4000).nullish(), how: z.string().max(4000).nullish(), ingredients: z.string().max(4000).nullish(), warnings: z.string().max(4000).nullish(),
    origin: z.string().max(200).nullish(), importer: z.string().max(200).nullish(), net_qty: z.string().max(200).nullish(), batch: z.string().max(200).nullish(),
  }).nullish(),
})
export type QuickProductEditBodyType = z.infer<typeof QuickProductEditBody>

export const WebsiteBody = z.object({ visible: z.boolean() })
export type WebsiteBodyType = z.infer<typeof WebsiteBody>

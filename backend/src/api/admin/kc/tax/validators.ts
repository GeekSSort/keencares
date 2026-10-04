import { z } from "@medusajs/framework/zod"

export const TaxBody = z.object({
  on: z.boolean(),
  country: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2, "Give the tax a name, such as VAT or GST").max(20),
  rate: z.number().min(0).max(50),
  included: z.boolean(),
  number: z.string().trim().max(40),
}).refine((b) => !b.on || b.rate > 0, "Enter the tax rate")
export type TaxBodyType = z.infer<typeof TaxBody>

// one product's own rate; null puts it back on the shop's rate
export const ProductTaxBody = z.object({ product_id: z.string().min(1), rate: z.number().min(0).max(50).nullable() })
export type ProductTaxBodyType = z.infer<typeof ProductTaxBody>

export const CategoryTaxBody = z.object({ category_id: z.string().min(1), rate: z.number().min(0).max(50).nullable() })
export type CategoryTaxBodyType = z.infer<typeof CategoryTaxBody>

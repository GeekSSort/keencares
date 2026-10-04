import { z } from "@medusajs/framework/zod"

export const PurchaseBody = z.object({
  supplier: z.string().trim().min(1, "Enter the supplier").max(120),
  bought_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date"),
  invoice_no: z.string().trim().max(60).nullish(),
  items: z.array(z.object({
    variant_id: z.string().min(1),
    quantity: z.number().int().min(1).max(100000),
    // what one unit cost, in taka
    cost: z.number().min(0).max(10000000),
  })).min(1, "Add at least one product").max(200),
  paid: z.number().int("Use whole taka").min(0).max(1000000000),
  note: z.string().trim().max(200).nullish(),
})
export type PurchaseBodyType = z.infer<typeof PurchaseBody>

export const PurchasePayBody = z.object({ amount: z.number().int("Use whole taka").min(1).max(1000000000) })
export type PurchasePayBodyType = z.infer<typeof PurchasePayBody>

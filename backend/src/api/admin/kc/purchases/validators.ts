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
    // a new selling price for the product, when the owner changed it on the purchase line
    price: z.number().int("Use whole taka").min(1).max(10000000).nullish(),
    // the expiry month printed on this delivery's packs, "YYYY-MM"
    expiry: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).nullish(),
  })).min(1, "Add at least one product").max(200),
  paid: z.number().int("Use whole taka").min(0).max(1000000000),
  // the tax shown on the supplier's invoice, if any
  tax: z.number().min(0).max(1000000000).nullish(),
  note: z.string().trim().max(200).nullish(),
  // `paid` was taken from the till drawer
  from_drawer: z.boolean().optional(),
  request_key: z.string().max(80).optional(),
})
export type PurchaseBodyType = z.infer<typeof PurchaseBody>

const paying = { from_drawer: z.boolean().optional(), request_key: z.string().max(80).optional() }
export const PurchasePayBody = z.object({ amount: z.number().int("Use whole taka").min(1).max(1000000000), ...paying })
export type PurchasePayBodyType = z.infer<typeof PurchasePayBody>

export const SupplierPayBody = z.object({ supplier: z.string().trim().min(1).max(120), amount: z.number().int("Use whole taka").min(1).max(1000000000), ...paying })
export type SupplierPayBodyType = z.infer<typeof SupplierPayBody>

export const PurchaseEditBody = z.object({
  supplier: z.string().trim().min(1, "Enter the supplier").max(120),
  bought_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose the date"),
  invoice_no: z.string().trim().max(60).nullish(),
  note: z.string().trim().max(200).nullish(),
  tax: z.number().min(0).max(1000000000).nullish(),
})
export type PurchaseEditBodyType = z.infer<typeof PurchaseEditBody>

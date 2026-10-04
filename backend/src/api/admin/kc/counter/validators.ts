import { z } from "@medusajs/framework/zod"
import { COUNTER_PAYMENTS } from "../../../../lib/counter"

export const CounterSaleBody = z.object({
  items: z.array(z.object({ variant_id: z.string().min(1), quantity: z.number().int().min(1).max(999) })).min(1, "Add at least one product").max(100),
  payment: z.enum(COUNTER_PAYMENTS),
  phone: z.string().trim().max(20).nullish(),
  name: z.string().trim().max(80).nullish(),
  promo_code: z.string().trim().max(40).nullish(),
  // the TrxID from the customer's bKash confirmation; required when payment is bkash (checked in sellAtCounter)
  transaction_id: z.string().trim().max(40).nullish(),
})
export type CounterSaleBodyType = z.infer<typeof CounterSaleBody>

export const StockBody = z.object({ variant_id: z.string().min(1), quantity: z.number().int().min(0).max(100000) })
export type StockBodyType = z.infer<typeof StockBody>

export const BarcodeBody = z.object({ variant_id: z.string().min(1), barcode: z.string().trim().min(4).max(64) })
export type BarcodeBodyType = z.infer<typeof BarcodeBody>

export const CounterReturnBody = z.object({
  order_id: z.string().min(1),
  items: z.array(z.object({ id: z.string().min(1), quantity: z.number().int().min(1).max(999) })).min(1, "Choose at least one product to return").max(100),
  // how the money goes back to the customer
  refund_by: z.enum(COUNTER_PAYMENTS),
  note: z.string().trim().max(200).nullish(),
})
export type CounterReturnBodyType = z.infer<typeof CounterReturnBody>

// the buying price of one unit, in taka; null clears it
export const CostBody = z.object({ variant_id: z.string().min(1), cost: z.number().min(0).max(10000000).nullable() })
export type CostBodyType = z.infer<typeof CostBody>

export const CashClosingBody = z.object({
  counted: z.number().int("Use whole taka").min(0).max(100000000),
  // left in the drawer for the next day
  carried: z.number().int().min(0).max(100000000),
  note: z.string().trim().max(200).nullish(),
})
export type CashClosingBodyType = z.infer<typeof CashClosingBody>

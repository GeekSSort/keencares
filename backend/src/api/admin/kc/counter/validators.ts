import { z } from "@medusajs/framework/zod"
import { COUNTER_PAYMENTS, SALE_PAYMENTS } from "../../../../lib/counter-rules"

export const CounterSaleBody = z.object({
  items: z.array(z.object({ variant_id: z.string().min(1), quantity: z.number().int().min(1).max(999) })).min(1, "Add at least one product").max(100),
  // "due" = sold on credit; the customer's number is then required (checked in sellAtCounter)
  payment: z.enum(SALE_PAYMENTS),
  // paid in two parts: this method took this much, `payment` took the rest
  also: z.object({ method: z.enum(SALE_PAYMENTS), amount: z.number().positive().max(10000000) }).nullish(),
  phone: z.string().trim().max(20).nullish(),
  name: z.string().trim().max(80).nullish(),
  promo_code: z.string().trim().max(40).nullish(),
  // money taken off at the till, in whole taka; spread over the lines by sellAtCounter
  discount: z.number().int("Use whole taka").min(0).max(10000000).nullish(),
  // the TrxID from the customer's bKash confirmation; required when payment is bkash (checked in sellAtCounter)
  transaction_id: z.string().trim().max(40).nullish(),
  // made by the till once per sale attempt (see sellAtCounter): a repeat of the same sale returns the order it already became
  sale_key: z.string().trim().min(8).max(80).nullish(),
})
export type CounterSaleBodyType = z.infer<typeof CounterSaleBody>

export const StockBody = z.object({ variant_id: z.string().min(1), quantity: z.number().int().min(0).max(100000) })
export type StockBodyType = z.infer<typeof StockBody>

export const BarcodeBody = z.object({ variant_id: z.string().min(1), barcode: z.string().trim().min(4).max(64) })
export type BarcodeBodyType = z.infer<typeof BarcodeBody>

export const CounterReturnBody = z.object({
  order_id: z.string().min(1),
  items: z.array(z.object({ id: z.string().min(1), quantity: z.number().int().min(1).max(999), damaged: z.boolean().optional() })).min(1, "Choose at least one product to return").max(100),
  // how the money goes back to the customer
  // "due" takes it off what the customer owes instead of handing money back
  refund_by: z.enum(SALE_PAYMENTS),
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

// what the customer pays for one unit, in whole taka
// `price` is what the customer pays; `was` is the old, crossed-out price shown beside it. One of the two per call.
export const PriceBody = z.object({
  variant_id: z.string().min(1),
  price: z.number().int("Use whole taka").min(1, "Enter a price").max(10000000).optional(),
  was: z.number().int("Use whole taka").min(1).max(10000000).optional(),
}).refine((b) => (b.price === undefined) !== (b.was === undefined), "Send the selling price or the old price")
export type PriceBodyType = z.infer<typeof PriceBody>

// the month printed on the pack, "YYYY-MM"; null clears it
export const ExpiryBody = z.object({ product_id: z.string().min(1), expiry: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Choose the month and year").nullable() })
export type ExpiryBodyType = z.infer<typeof ExpiryBody>

export const CounterPaymentEditBody = z.object({ payment: z.enum(COUNTER_PAYMENTS), transaction_id: z.string().trim().max(40).nullish() })
export type CounterPaymentEditBodyType = z.infer<typeof CounterPaymentEditBody>

export const CashClosingEditBody = z.object({ counted: z.number().int("Use whole taka").min(0).max(100000000), carried: z.number().int().min(0).max(100000000), note: z.string().trim().max(200).nullish() })
export type CashClosingEditBodyType = z.infer<typeof CashClosingEditBody>

// money a customer pays towards what they owe
export const DueCollectBody = z.object({ phone: z.string().trim().min(6).max(20), amount: z.number().positive("Enter the amount").max(100000000), by: z.enum(COUNTER_PAYMENTS), request_key: z.string().max(80).optional() })
export type DueCollectBodyType = z.infer<typeof DueCollectBody>

// sales made at the counter while the internet was down, sent by the desktop app when it is back
export const OfflineSalesBody = z.object({
  sales: z.array(z.object({
    offline_id: z.string().uuid(),
    receipt_no: z.string().regex(/^OFF-[0-9-]{3,20}$/),
    sold_at: z.string().datetime(),
    items: z.array(z.object({ variant_id: z.string().min(1), quantity: z.number().int().min(1).max(999), unit_price: z.number().min(0).max(10000000) })).min(1).max(100),
    discount: z.number().int().min(0).max(10000000).nullish(),
    payment: z.enum(COUNTER_PAYMENTS),
    transaction_id: z.string().trim().max(40).nullish(),
    payable: z.number().min(0).max(100000000),
  })).min(1).max(50),
})
export type OfflineSalesBodyType = z.infer<typeof OfflineSalesBody>

// a sale put aside at the till: the lines as they were, so it can be taken back as it was
export const HeldBody = z.object({
  lines: z.array(z.object({ variant_id: z.string().min(1), quantity: z.number().int().min(1).max(999) }).passthrough()).min(1).max(100),
  phone: z.string().max(20).default(""),
  name: z.string().max(80).default(""),
  discount: z.string().max(10).default(""),
  promo: z.object({ code: z.string().max(40), taka: z.number() }).nullish(),
})
export type HeldBodyType = z.infer<typeof HeldBody>

import { z } from "@medusajs/framework/zod"

// the whole receipt setting; anything left out takes its standard value (normalizeReceipt in lib/receipt-settings.ts)
export const ReceiptBody = z.object({
  paper: z.union([z.literal(58), z.literal(80)]).optional(),
  size: z.enum(["small", "normal", "large"]).optional(),
  show: z.object({
    logo: z.boolean(), phone: z.boolean(), tax_no: z.boolean(), customer: z.boolean(), barcode: z.boolean(), qr: z.boolean(), web: z.boolean(),
  }).partial().optional(),
  thanks_en: z.string().max(120).optional(), thanks_bn: z.string().max(120).optional(),
  footer_en: z.string().max(160).optional(), footer_bn: z.string().max(160).optional(),
  return_days: z.number().int().min(0).max(365).optional(),
})
export type ReceiptBodyType = z.infer<typeof ReceiptBody>

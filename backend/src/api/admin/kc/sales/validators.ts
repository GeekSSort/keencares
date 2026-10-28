import { z } from "@medusajs/framework/zod"

const fields = {
  name: z.string().trim().min(1).max(80),
  kind: z.enum(["percentage", "fixed"]),
  amount: z.number().int().min(1),
  scope: z.enum(["all", "category", "products"]),
  ids: z.array(z.string()).max(500),
  starts_at: z.string().datetime({ offset: true }).nullish(),
  ends_at: z.string().datetime({ offset: true }).nullish(),
  on: z.boolean(),
}
const sane = (b: { kind?: string; amount?: number; scope?: string; ids?: string[]; starts_at?: string | null; ends_at?: string | null }) =>
  !(b.kind === "percentage" && (b.amount ?? 0) > 90) && !(b.scope && b.scope !== "all" && !b.ids?.length) && !(b.starts_at && b.ends_at && +new Date(b.ends_at) <= +new Date(b.starts_at))
const message = "Check the sale: at most 90% off, pick a category or products, and the end must be after the start"

export const SaleBody = z.object({ ...fields, ids: fields.ids.default([]), on: fields.on.default(true) }).refine(sane, message)
export type SaleBodyType = z.infer<typeof SaleBody>

export const SaleUpdateBody = z.object(fields).partial().refine(sane, message)
export type SaleUpdateBodyType = z.infer<typeof SaleUpdateBody>

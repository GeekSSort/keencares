import { z } from "@medusajs/framework/zod"
import { CONTACT_HOW } from "../../../../lib/refills"

export const ContactBody = z.object({
  phone: z.string().trim().min(10).max(20),
  how: z.enum(CONTACT_HOW),
  product_id: z.string().nullish(),
  order_id: z.string().nullish(),
  note: z.string().trim().max(500).nullish(),
  due_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date").nullish(),
})
export type ContactBodyType = z.infer<typeof ContactBody>

export const CrmSettingsBody = z.object({
  auto: z.boolean(),
  days_before: z.number().int("Use whole days").min(0).max(30),
  counter_sms: z.boolean(),
})
export type CrmSettingsBodyType = z.infer<typeof CrmSettingsBody>

export const LastsBody = z.object({
  product_id: z.string(),
  // null clears it
  days: z.number().int("Use whole days").min(1).max(730).nullable(),
})
export type LastsBodyType = z.infer<typeof LastsBody>

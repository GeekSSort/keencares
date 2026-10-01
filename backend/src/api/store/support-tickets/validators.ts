import { z } from "@medusajs/framework/zod"

export const TicketBody = z.object({
  name: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(10).max(20),
  email: z.string().trim().email().max(120).optional().or(z.literal("")).nullable(),
  order_number: z.string().trim().max(30).optional().nullable(),
  topic: z.enum(["order", "delivery", "product", "refund", "other"]).default("other"),
  message: z.string().trim().min(10, "Please tell us a little more").max(3000),
  // honeypot — real people never fill it
  website: z.string().max(200).optional().nullable(),
})
export type TicketBodyType = z.infer<typeof TicketBody>

export const TicketUpdateBody = z.object({
  status: z.enum(["open", "resolved"]).optional(),
  staff_note: z.string().max(3000).optional().nullable(),
})
export type TicketUpdateBodyType = z.infer<typeof TicketUpdateBody>

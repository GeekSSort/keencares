import { z } from "@medusajs/framework/zod"

/** Meta events the browser may relay (Purchase and Subscribe come from the order itself, never from a browser: plan 5). */
export const RELAY_EVENTS = ["PageView", "ViewContent", "Search", "AddToCart", "InitiateCheckout", "AddContactInfo", "AddPaymentInfo", "Contact", "CompleteRegistration"] as const

const text = (n: number) => z.string().trim().max(n)
export const AdEventBody = z.object({
  event_name: z.enum(RELAY_EVENTS),
  event_id: z.string().trim().min(6).max(100),
  event_time: z.number().int().positive().optional(),
  url: text(500).optional(),
  custom_data: z.record(z.string(), z.unknown()).optional(),
  // plain values from lib/tracking/match.ts, hashed here
  user_data: z.object({ ph: text(20), em: text(200), fn: text(80), ln: text(80), ct: text(80), st: text(80), country: text(4), external_id: text(80) }).partial().optional(),
  fbp: text(200).optional(),
  fbc: text(600).optional(),
})
export type AdEventBodyType = z.infer<typeof AdEventBody>

export const AdAckBody = z.object({ order_id: z.string().trim().regex(/^order_[A-Za-z0-9]{10,40}$/) })
export type AdAckBodyType = z.infer<typeof AdAckBody>

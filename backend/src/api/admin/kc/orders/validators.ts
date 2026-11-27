import { z } from "@medusajs/framework/zod"

// Body of the order buttons on the Order desk and the order page. A value outside these is refused (400), never guessed:
// a typo in `decision` used to confirm the order and text the customer.
export const CourierBookBody = z.object({
  courier: z.enum(["steadfast", "pathao", "carrybee"]).nullish(),
  note: z.string().trim().max(300).nullish(),
})
export type CourierBookBodyType = z.infer<typeof CourierBookBody>

export const ConfirmationBody = z.object({
  decision: z.enum(["confirmed", "cancelled"]),
  note: z.string().trim().max(500).nullish(),
})
export type ConfirmationBodyType = z.infer<typeof ConfirmationBody>

// by hand, for a parcel booked in the courier's own panel: any courier name, so a string, not just the ones we can book
export const DeliveredBody = z.object({
  courier: z.string().trim().max(40).nullish(),
  tracking: z.string().trim().max(40).nullish(),
})
export type DeliveredBodyType = z.infer<typeof DeliveredBody>

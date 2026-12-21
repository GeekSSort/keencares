import { z } from "@medusajs/framework/zod"

export const DeviceRegisterBody = z.object({ name: z.string().max(200).optional(), version: z.string().max(40).optional() })
export type DeviceRegisterBodyType = z.infer<typeof DeviceRegisterBody>
export const DeviceChangeBody = z.object({ name: z.string().max(200).optional(), on: z.boolean().optional() })
export type DeviceChangeBodyType = z.infer<typeof DeviceChangeBody>
export const DeviceTokenBody = z.object({
  id: z.string().max(80),
  secret: z.string().max(200),
  version: z.string().max(40).optional(),
  // a person at the lock screen (lib/staff-pin.ts): their PIN, or later in the shift the ticket it gave
  user_id: z.string().max(80).optional(),
  pin: z.string().max(12).optional(),
  ticket: z.string().max(200).optional(),
})
export type DeviceTokenBodyType = z.infer<typeof DeviceTokenBody>

export const DeviceAskBody = z.object({ id: z.string().max(80), secret: z.string().max(200), version: z.string().max(40).optional() })
export type DeviceAskBodyType = z.infer<typeof DeviceAskBody>
export const DeviceOwnPinBody = DeviceAskBody.extend({ email: z.string().trim().max(120), password: z.string().max(200), pin: z.string().max(12) })
export type DeviceOwnPinBodyType = z.infer<typeof DeviceOwnPinBody>

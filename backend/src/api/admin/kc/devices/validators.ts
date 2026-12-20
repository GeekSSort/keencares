import { z } from "@medusajs/framework/zod"

export const DeviceRegisterBody = z.object({ name: z.string().max(200).optional(), version: z.string().max(40).optional() })
export type DeviceRegisterBodyType = z.infer<typeof DeviceRegisterBody>
export const DeviceChangeBody = z.object({ name: z.string().max(200).optional(), on: z.boolean().optional() })
export type DeviceChangeBodyType = z.infer<typeof DeviceChangeBody>
export const DeviceTokenBody = z.object({ id: z.string().max(80), secret: z.string().max(200), version: z.string().max(40).optional() })
export type DeviceTokenBodyType = z.infer<typeof DeviceTokenBody>

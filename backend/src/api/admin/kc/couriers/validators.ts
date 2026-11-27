import { z } from "@medusajs/framework/zod"

// one courier's card; a blank secret keeps the saved one, `clear` forgets everything saved (back to .env)
export const CourierBody = z.object({
  courier: z.enum(["steadfast", "pathao", "carrybee"]),
  on: z.boolean(),
  values: z.record(z.string(), z.string().max(500)).optional(),
  clear: z.boolean().optional(),
})
export type CourierBodyType = z.infer<typeof CourierBody>

export const CourierTestBody = z.object({ courier: z.enum(["steadfast", "pathao", "carrybee"]) })
export type CourierTestBodyType = z.infer<typeof CourierTestBody>

import { z } from "@medusajs/framework/zod"

export const ImportStartBody = z.object({ id: z.string().min(1).max(40) })
export type ImportStartBodyType = z.infer<typeof ImportStartBody>

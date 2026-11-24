import { z } from "@medusajs/framework/zod"

export const ClientErrorBody = z.object({
  // the page that hit its error screen (a path, no query), a short message or the digest Next gives an error, nothing about the visitor
  path: z.string().trim().max(200),
  message: z.string().trim().max(300).optional(),
  digest: z.string().trim().max(80).optional(),
})
export type ClientErrorBodyType = z.infer<typeof ClientErrorBody>

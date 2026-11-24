import { z } from "@medusajs/framework/zod"

const Pair = z.object({ en: z.string().max(200), bn: z.string().max(200) })

// every block is optional: a call replaces only the blocks it sends
export const ProductPageBody = z.object({
  strip: z.object({ on: z.boolean(), lines: z.array(Pair).max(3) }).optional(),
  compare: z.object({ on: z.boolean(), title: Pair, rows: z.array(z.object({ q: Pair, us: Pair, them: Pair })).max(6) }).optional(),
  help: z.object({ on: z.boolean(), title: Pair, text: Pair }).optional(),
  packs: z.object({ on: z.boolean(), options: z.array(z.number().int().min(1).max(10)).max(5) }).optional(),
})
export type ProductPageBodyType = z.infer<typeof ProductPageBody>

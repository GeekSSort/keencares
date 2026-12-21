import { z } from "@medusajs/framework/zod"

// every box optional: a box left out is not changed, an empty one is removed; a secret box left empty keeps the saved secret
const box = (n: number) => z.string().max(n).optional()
export const TrackingBody = z.object({
  gtm: box(30), ga4: box(30), pixel: box(30), ads: box(30), clarity: box(30), test_code: box(30), since: box(12),
  capi_token: box(1000), ga4_secret: box(200),
  ads_labels: z.object({ purchase: box(60), add_to_cart: box(60), begin_checkout: box(60), contact_click: box(60) }).optional(),
  clear: z.array(z.enum(["capi_token", "ga4_secret"])).max(2).optional(),
})
export type TrackingBodyType = z.infer<typeof TrackingBody>

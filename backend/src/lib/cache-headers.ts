import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/** A public answer may be kept by the phone, the browser or a CDN for a short while. */
export const PUBLIC_CACHE = "public, max-age=30, s-maxage=300, stale-while-revalidate=600"

/** Only when nothing says who is asking: a sign-in header or a session cookie can change the answer (customer-group prices). */
export const cacheable = (req: Pick<MedusaRequest, "headers" | "method">) =>
  req.method === "GET" && !req.headers.authorization && !req.headers.cookie

/** For the public catalogue lists: products, categories, banners, tags, regions and the app's home. Never for carts, customers or orders. */
export function publicCache(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  if (cacheable(req)) {
    res.setHeader("Cache-Control", PUBLIC_CACHE)
    // the publishable key decides which sales channel answers; the region and fields are already in the URL
    res.setHeader("Vary", "x-publishable-api-key")
  }
  next()
}

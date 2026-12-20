import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * What a shopper's browser or app may write into a cart's (and a line's) metadata. Medusa copies a cart's metadata onto the order, and the shop
 * reads `kc_*` keys on an order as its own: `kc_channel: "counter"` skips the COD confirmation and the SMS, `kc_counter_parts: { due }` lists a
 * debt under a stranger's number, `kc_counter_parts: { cash }` adds cash to the drawer, `kc_confirmation: "confirmed"` skips the call,
 * `kc_cost` on a line lowers the profit. Only these five keys are ever sent by the website and the app (`placeKcOrder`, `app/src/app/checkout.tsx`);
 * every other `kc_` key is dropped. Keys that do not start with `kc_` are left alone.
 */
export const CART_META_ALLOWED = ["kc_note", "kc_sms_ok", "kc_phone", "kc_source", "kc_attr", "kc_track"] as const

/** Pure: a copy of `meta` without the `kc_` keys a shopper may not set (and with `kc_source` limited to what the clients send). */
export function scrubCartMetadata(meta: unknown): unknown {
  if (!meta || typeof meta !== "object" || Array.isArray(meta)) return meta
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(meta as Record<string, unknown>)) {
    if (k.startsWith("kc_") && !(CART_META_ALLOWED as readonly string[]).includes(k)) continue
    if (k === "kc_source" && v !== "web" && v !== "app") continue
    // the ad ids saved at checkout (storefront savedTracking): a small object of short strings, nothing else
    if (k === "kc_track" && (!v || typeof v !== "object" || Array.isArray(v) || JSON.stringify(v).length > 2000)) continue
    out[k] = v
  }
  return out
}

const scrub = (body: unknown) => (body && typeof body === "object" && "metadata" in (body as object) ? { ...(body as object), metadata: scrubCartMetadata((body as { metadata?: unknown }).metadata) } : body)

/** Middleware for the cart routes a shopper can reach: creating and updating a cart, adding and changing a line. */
export function guardCartMetadata(req: MedusaRequest, _res: MedusaResponse, next: MedusaNextFunction) {
  req.body = scrub(req.body) as typeof req.body
  const r = req as unknown as { validatedBody?: unknown }
  if (r.validatedBody) r.validatedBody = scrub(r.validatedBody)
  next()
}

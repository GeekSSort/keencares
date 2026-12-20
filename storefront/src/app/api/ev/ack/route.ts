import { relay } from "@lib/tracking/relay"

/**
 * POST /api/ev/ack {order_id}: the order-placed page sent GA4 its purchase, so the server does not send a second one. Without this
 * call (the page never opened, an ad blocker), the server sends GA4 the purchase itself after 30 minutes (backend job kc-ga4-purchase).
 */
export async function POST(req: Request) {
  const text = await req.text()
  if (text.length > 1000) return new Response(null, { status: 413 })
  let body: { order_id?: unknown }
  try { body = JSON.parse(text) } catch { return new Response(null, { status: 400 }) }
  if (typeof body.order_id !== "string" || !/^order_[A-Za-z0-9]{10,40}$/.test(body.order_id)) return new Response(null, { status: 400 })
  await relay("/store/kc/ad-events/ack", req, { order_id: body.order_id })
  return new Response(null, { status: 204, headers: { "cache-control": "no-store" } })
}

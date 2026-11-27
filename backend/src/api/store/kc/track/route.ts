import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { normalizeBdPhone } from "../../../../lib/phone"
import { courierLabel } from "../../../../lib/courier-settings"

/** POST /store/kc/track { phone, order } — order status for guests (needs both the phone and the order number). */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b = (req.body || {}) as { phone?: string; order?: string | number }
  const phone = normalizeBdPhone(b.phone)
  const no = Number(String(b.order || "").replace(/\D/g, ""))
  if (!phone || !no) return res.status(400).json({ message: "Enter your mobile number and order number" })
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id", "display_id", "status", "created_at", "total", "currency_code", "metadata",
      "shipping_address.phone", "shipping_address.first_name", "shipping_address.city",
      "items.product_title", "items.quantity", "items.thumbnail",
      "fulfillments.shipped_at", "fulfillments.delivered_at", "fulfillments.created_at",
    ],
    filters: { display_id: no } as any,
  })
  const o: any = data[0]
  // same answer for "wrong phone" and "no such order" so numbers can't be probed
  if (!o || normalizeBdPhone(o.shipping_address?.phone) !== phone) return res.status(404).json({ message: "No order found with that phone and order number" })
  const m = o.metadata || {}
  const f = (o.fulfillments || [])[0] || {}
  const c = m.kc_courier || null
  const cancelled = o.status === "canceled" || m.kc_confirmation === "cancelled"
  const steps = [
    { key: "placed", label: "Order placed", at: o.created_at, done: true },
    { key: "confirmed", label: m.kc_payment === "prepaid" ? "Paid & confirmed" : "Confirmed", at: m.kc_confirmed_at || null, done: m.kc_confirmation === "confirmed" || !!c },
    { key: "shipped", label: c ? `With ${courierLabel(c.name)}` : "Handed to courier", at: f.shipped_at || c?.booked_at || null, done: !!(f.shipped_at || c) },
    { key: "delivered", label: "Delivered", at: f.delivered_at || null, done: !!f.delivered_at || c?.status === "delivered" },
  ]
  res.json({
    order: {
      display_id: o.display_id,
      name: o.shipping_address?.first_name,
      city: o.shipping_address?.city,
      total: o.total,
      currency_code: o.currency_code,
      cancelled,
      steps,
      courier: c ? { name: c.name, tracking_code: c.tracking_code, tracking_url: c.tracking_url, status: c.courier_status || c.status } : null,
      items: (o.items || []).map((i: any) => ({ title: i.product_title, quantity: i.quantity, thumbnail: i.thumbnail })),
    },
  })
}

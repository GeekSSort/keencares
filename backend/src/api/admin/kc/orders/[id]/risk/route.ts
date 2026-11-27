import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { courierEnabled } from "../../../../../../lib/couriers"
import { hasRealEmail } from "../../../../../../lib/emails"
import { getOrder, isCod, payments } from "../../../../../../lib/orders"
import { stageOf } from "../../../../../../lib/order-lifecycle"
import { phoneRisk } from "../../../../../../lib/risk"

const PAY: Record<string, string> = { pp_system_default: "Cash on Delivery", pp_bkash_bkash: "bKash", pp_sslcommerz_sslcommerz: "Card / mobile banking" }

/** Everything the order cockpit needs, in plain words: stage, next step, money, customer, risk, courier. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const order = await getOrder(req.scope, req.params.id)
  if (!order) return res.status(404).json({ message: "Order not found" })
  const risk = await phoneRisk(req.scope, order.shipping_address?.phone, order.id)
  const m = order.metadata || {}
  const pays = payments(order)
  const provider = pays[0]?.provider_id || "pp_system_default"
  const cod = isCod(order)
  const f = (order.fulfillments || [])[0]
  const confirmation = m.kc_confirmation || "pending"
  // the card's words for the one rule in lib/order-lifecycle.ts (a parcel booked by hand has a fulfillment but no courier record: still "shipped")
  const st = stageOf(order)
  const stage = st === "cancelled" || st === "delivered" ? st : st === "confirmed" || st === "pending" ? (f ? "shipped" : st === "confirmed" ? "confirmed" : "placed") : "shipped"
  const a = order.shipping_address || {}
  res.json({
    id: order.id,
    display_id: order.display_id,
    created_at: order.created_at,
    stage,
    cod,
    paid: !cod || pays.some((p: any) => p.captured_at),
    payment_label: PAY[provider] || provider,
    confirmation,
    confirmed_by: m.kc_confirmed_by || null,
    confirmed_at: m.kc_confirmed_at || null,
    staff_note: m.kc_staff_note || "",
    rider_note: m.kc_note || "",
    courier: m.kc_courier || null,
    couriers: { steadfast: await courierEnabled(req.scope, "steadfast"), pathao: await courierEnabled(req.scope, "pathao"), carrybee: await courierEnabled(req.scope, "carrybee") },
    risk,
    phone: a.phone || null,
    customer: {
      name: [a.first_name, a.last_name].filter(Boolean).join(" "),
      phone: a.phone || null,
      email: hasRealEmail(order.email) ? order.email : null,
      address: [a.address_1, a.address_2].filter(Boolean).join(", "),
      city: a.city || "",
    },
    money: {
      items: Number(order.item_subtotal ?? order.subtotal ?? 0),
      delivery: Number(order.shipping_total || 0),
      discount: Number(order.discount_total || 0),
      total: Number(order.total || 0),
    },
    items: (order.items || []).map((i: any) => ({
      id: i.id,
      title: i.product_title || i.title,
      variant: i.variant_title && !["Default", "Default variant", i.product_title].includes(i.variant_title) ? i.variant_title : null,
      thumbnail: i.thumbnail,
      quantity: Number(i.quantity),
      unit_price: Number(i.unit_price),
      bundle: i.metadata?.kc_bundle_title || null,
    })),
  })
}

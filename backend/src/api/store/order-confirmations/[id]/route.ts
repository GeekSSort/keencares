import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { verifyToken } from "../../../../lib/tokens"
import { decideOrder } from "../../../../lib/confirm"
import { getOrder } from "../../../../lib/orders"

const view = (o: any) => ({
  id: o.id,
  display_id: o.display_id,
  status: o.status,
  confirmation: o.metadata?.kc_confirmation || "pending",
  total: o.total,
  currency_code: o.currency_code,
  name: o.shipping_address?.first_name,
  address: [o.shipping_address?.address_1, o.shipping_address?.city].filter(Boolean).join(", "),
  items: (o.items || []).map((i: any) => ({ title: i.product_title || i.title, quantity: i.quantity, thumbnail: i.thumbnail })),
  shipped: (o.fulfillments || []).length > 0,
})

async function load(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id
  const t = String((req.query.t as string) || (req.body as any)?.t || "")
  if (!verifyToken(id, t)) {
    res.status(403).json({ message: "This link is not valid" })
    return null
  }
  const order = await getOrder(req.scope, id)
  if (!order) {
    res.status(404).json({ message: "Order not found" })
    return null
  }
  return order
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const order = await load(req, res)
  if (order) res.json({ order: view(order) })
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const order = await load(req, res)
  if (!order) return
  const decision = (req.body as any)?.decision === "cancel" ? "cancelled" : "confirmed"
  try {
    await decideOrder(req.scope, order.id, decision, "customer")
  } catch (e: any) {
    return res.status(400).json({ message: e.message })
  }
  const fresh = await getOrder(req.scope, order.id)
  res.json({ order: view(fresh) })
}

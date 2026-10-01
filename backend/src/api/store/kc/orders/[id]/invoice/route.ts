import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ordersForPrint, renderPrint } from "../../../../../../lib/print"

/** Customer invoice (the order id acts as the key, like the order confirmation page). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  if (!/^order_[A-Z0-9]+$/i.test(req.params.id)) return res.status(404).send("Not found")
  const [order] = await ordersForPrint(req.scope, [req.params.id])
  if (!order) return res.status(404).send("Not found")
  res.setHeader("Content-Type", "text/html; charset=utf-8")
  res.setHeader("Cache-Control", "private, no-store")
  res.setHeader("X-Robots-Tag", "noindex")
  res.send(renderPrint("invoice", [order]))
}

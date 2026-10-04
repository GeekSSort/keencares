import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { DocType, ordersForPrint, renderPrint } from "../../../../lib/print"

/** GET /admin/kc/print?doc=invoice|slip|label|receipt&ids=order_1,order_2[&auto=1] — printable pages (A4 or 4×6" label). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  const doc = (["invoice", "slip", "label", "receipt"].includes(q.doc) ? q.doc : "invoice") as DocType
  const ids = String(q.ids || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 100)
  if (!ids.length) return res.status(400).send("No orders selected")
  const orders = await ordersForPrint(req.scope, ids)
  if (!orders.length) return res.status(404).send("Orders not found")
  res.setHeader("Content-Type", "text/html; charset=utf-8")
  res.setHeader("Cache-Control", "no-store")
  res.send(renderPrint(doc, orders))
}

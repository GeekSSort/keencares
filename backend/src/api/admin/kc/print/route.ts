import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { isCounterOrder } from "../../../../lib/counter-rules"
import { DocType, ordersForPrint, renderPrint, sampleReceiptOrder } from "../../../../lib/print"
import { getReceiptSettings, parseCopies, parseFit } from "../../../../lib/receipt-settings"
import { getTax } from "../../../../lib/tax"
import { roleOf } from "../../../../lib/roles"

/**
 * GET /admin/kc/print?doc=invoice|slip|label|receipt&ids=order_1,order_2[&auto=1] — printable pages (A4 or 4×6" label).
 * A receipt also takes the till computer's printer fit (fw, fx, fm, ff), copies=2, and test=1 (a made-up sale with a ruler, no ids).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  const doc = (["invoice", "slip", "label", "receipt"].includes(q.doc) ? q.doc : "invoice") as DocType
  const receiptOpts = doc === "receipt" ? { receipt: await getReceiptSettings(req.scope), fit: parseFit(q), copies: parseCopies(q.copies) } : {}
  if (doc === "receipt" && q.test === "1") {
    res.setHeader("Content-Type", "text/html; charset=utf-8")
    res.setHeader("Cache-Control", "no-store")
    return res.send(renderPrint("receipt", [{ ...sampleReceiptOrder(), kc_tax: await getTax(req.scope) }], { ...receiptOpts, test: true }))
  }
  const ids = String(q.ids || "").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 100)
  if (!ids.length) return res.status(400).send("No orders selected")
  const orders = await ordersForPrint(req.scope, ids)
  if (!orders.length) return res.status(404).send("Orders not found")
  // a cashier prints the counter's own receipts and labels; a website order's invoice or label carries the customer's name, phone and address,
  // and the till has no reason to print it (the order desk does that)
  const userId = (req as any).auth_context?.actor_id
  if (userId && (await roleOf(req.scope, userId)) === "cashier" && orders.some((o: any) => !isCounterOrder(o))) {
    return res.status(403).send("This login can only print counter sales. Ask the owner to print website orders.")
  }
  res.setHeader("Content-Type", "text/html; charset=utf-8")
  res.setHeader("Cache-Control", "no-store")
  res.send(renderPrint(doc, orders, receiptOpts))
}

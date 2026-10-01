import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { orderDeliveredEmail, orderPlacedEmail, orderShippedEmail, welcomeEmail } from "../../../../lib/emails"
import { getOrder } from "../../../../lib/orders"

/** GET /admin/kc/email-preview?template=placed|shipped|delivered|welcome[&order=order_…] — see an e-mail exactly as sent. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  let orderId = q.order
  if (!orderId) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "order", fields: ["id"], pagination: { take: 1, order: { created_at: "DESC" } } })
    orderId = (data[0] as any)?.id
  }
  const o = orderId ? await getOrder(req.scope, orderId) : null
  const t = q.template || "placed"
  let mail: { subject: string; html: string }
  if (t === "welcome") mail = welcomeEmail({ first_name: o?.shipping_address?.first_name || "Rahim" })
  else if (!o) return res.status(404).send("Place an order first to preview order e-mails")
  else if (t === "shipped") mail = orderShippedEmail({ ...o, metadata: { ...(o.metadata || {}), kc_courier: o.metadata?.kc_courier || { name: "steadfast", tracking_code: "SF123456", tracking_url: "https://steadfast.com.bd/t/SF123456" } } })
  else if (t === "delivered") mail = orderDeliveredEmail(o)
  else mail = orderPlacedEmail(o)
  res.setHeader("Content-Type", "text/html; charset=utf-8")
  res.send(mail.html.replace("<body", `<body data-subject="${mail.subject.replace(/"/g, "&quot;")}"`))
}

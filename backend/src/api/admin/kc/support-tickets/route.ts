import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../../lib/kc-service"

/** GET /admin/kc/support-tickets?status=open|resolved|overdue|all&q=&limit=&offset= */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  const filters: Record<string, any> = {}
  if (q.status === "overdue") Object.assign(filters, { status: "open", due_at: { $lt: new Date() } })
  else if (q.status && q.status !== "all") filters.status = q.status
  if (q.q) {
    const s = `%${q.q.trim()}%`
    filters.$or = [{ number: { $ilike: s } }, { name: { $ilike: s } }, { phone: { $ilike: s } }, { order_number: { $ilike: s } }, { message: { $ilike: s } }]
  }
  const service = kc(req.scope)
  const [tickets, count] = await service.listAndCountSupportTickets(filters, {
    order: { status: "ASC", due_at: "ASC" },
    take: Math.min(Number(q.limit) || 20, 100),
    skip: Number(q.offset) || 0,
  })
  const [, open_count] = await service.listAndCountSupportTickets({ status: "open" }, { take: 1 })
  const [, overdue_count] = await service.listAndCountSupportTickets({ status: "open", due_at: { $lt: new Date() } }, { take: 1 })
  res.json({ tickets, count, open_count, overdue_count })
}

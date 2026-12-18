import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { readRows } from "../../../../lib/read-all"
import { dhakaDay } from "../../../../lib/dates"
import { kc } from "../../../../lib/kc-service"
import { payFromDrawer } from "../../../../lib/drawer-payouts"
import { onceByKey } from "../../../../lib/once"
import { ExpenseBodyType } from "./validators"

/** GET /admin/kc/expenses?month=2026-10 — that month's expenses, newest first, with the total per category. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const month = /^\d{4}-\d{2}$/.test(String(req.query.month)) ? String(req.query.month) : dhakaDay(new Date()).slice(0, 7)
  const expenses = await readRows((skip, take) => kc(req.scope).listExpenses({ spent_on: { $gte: `${month}-01`, $lte: `${month}-31` } } as any, { order: { spent_on: "DESC", created_at: "DESC", id: "DESC" }, skip, take }))
  const by_category: Record<string, number> = {}
  for (const e of expenses) by_category[e.category] = (by_category[e.category] || 0) + Number(e.amount)
  // what each kind of expense cost the last time, so a regular one (rent, salaries) is one tap to enter again
  const recent = await kc(req.scope).listExpenses({}, { order: { spent_on: "DESC", created_at: "DESC" }, take: 300, select: ["category", "amount"] })
  const last: Record<string, number> = {}
  for (const e of recent) if (last[e.category] === undefined) last[e.category] = Number(e.amount)
  res.json({ month, expenses, total: expenses.reduce((s, e) => s + Number(e.amount), 0), by_category, last })
}

/** POST /admin/kc/expenses */
export async function POST(req: AuthenticatedMedusaRequest<ExpenseBodyType>, res: MedusaResponse) {
  const { request_key, from_drawer, ...body } = req.validatedBody
  const staff = req.auth_context?.actor_id
  const { value: expense } = await onceByKey(request_key, async () => {
    const saved = (await kc(req.scope).createExpenses({ ...body, note: body.note || null, created_by: staff || null } as any)) as any
    if (from_drawer) await payFromDrawer(req.scope, { amount: body.amount, reason: body.category.replace(/_/g, " "), ref: saved.id }, staff)
    return saved
  })
  res.status(201).json({ expense })
}

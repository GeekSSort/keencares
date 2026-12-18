import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk } from "../../../../../lib/activity"
import { correctPayout, removePayouts } from "../../../../../lib/drawer-payouts"
import { kc } from "../../../../../lib/kc-service"
import { ExpenseBodyType } from "../validators"

const words = (e: { category: string; amount: number; spent_on: string }) => `${e.category.replace(/_/g, " ")} ${tk(e.amount)} on ${e.spent_on}`

export async function POST(req: MedusaRequest<ExpenseBodyType>, res: MedusaResponse) {
  const before = await kc(req.scope).retrieveExpense(req.params.id)
  const { request_key: _key, from_drawer: _drawer, ...body } = req.validatedBody
  const expense = await kc(req.scope).updateExpenses({ id: req.params.id, ...body, note: body.note || null } as any)
  await correctPayout(req.scope, req.params.id, body.amount)
  await record(req, "expense.edit", "Expense corrected", `${words(before as any)} → ${words(expense as any)}`)
  res.json({ expense })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const before = await kc(req.scope).retrieveExpense(req.params.id)
  await kc(req.scope).deleteExpenses(req.params.id)
  await removePayouts(req.scope, req.params.id)
  await record(req, "expense.delete", "Expense deleted", words(before as any))
  res.json({ id: req.params.id, object: "expense", deleted: true })
}

import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../../../lib/reviews"
import { ExpenseBodyType } from "../validators"

export async function POST(req: MedusaRequest<ExpenseBodyType>, res: MedusaResponse) {
  const expense = await kc(req.scope).updateExpenses({ id: req.params.id, ...req.validatedBody, note: req.validatedBody.note || null } as any)
  res.json({ expense })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  await kc(req.scope).deleteExpenses(req.params.id)
  res.json({ id: req.params.id, object: "expense", deleted: true })
}

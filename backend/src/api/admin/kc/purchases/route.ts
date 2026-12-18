import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk } from "../../../../lib/activity"
import { listPurchases, receivePurchase } from "../../../../lib/purchases"
import { payFromDrawer } from "../../../../lib/drawer-payouts"
import { onceByKey } from "../../../../lib/once"
import { PurchaseBodyType } from "./validators"

/** GET /admin/kc/purchases?month=2026-10 — that month's purchases and what is owed to each supplier. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await listPurchases(req.scope, req.query.month as string | undefined))
}

/** POST /admin/kc/purchases — record stock bought; adds it to the shelf counts and updates cost prices. */
export async function POST(req: AuthenticatedMedusaRequest<PurchaseBodyType>, res: MedusaResponse) {
  const { request_key, from_drawer, ...body } = req.validatedBody
  const staff = req.auth_context?.actor_id
  const { value: purchase, again } = await onceByKey(request_key, async () => {
    const saved = await receivePurchase(req.scope, body, staff)
    if (from_drawer) await payFromDrawer(req.scope, { amount: body.paid, reason: `Paid ${saved.supplier}`, ref: saved.id }, staff)
    return saved
  })
  if (again) return res.status(200).json({ purchase })
  await record(req, "purchase.add", `Purchase from ${purchase.supplier}`, `${tk(Number(purchase.total))}, ${req.validatedBody.items.reduce((n, i) => n + i.quantity, 0)} pieces added to stock; ${tk(Number(purchase.paid))} paid`)
  res.status(201).json({ purchase })
}

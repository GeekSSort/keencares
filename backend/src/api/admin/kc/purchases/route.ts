import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { listPurchases, receivePurchase } from "../../../../lib/purchases"
import { PurchaseBodyType } from "./validators"

/** GET /admin/kc/purchases?month=2026-10 — that month's purchases and what is owed to each supplier. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await listPurchases(req.scope, req.query.month as string | undefined))
}

/** POST /admin/kc/purchases — record stock bought; adds it to the shelf counts and updates cost prices. */
export async function POST(req: AuthenticatedMedusaRequest<PurchaseBodyType>, res: MedusaResponse) {
  res.status(201).json({ purchase: await receivePurchase(req.scope, req.validatedBody, req.auth_context?.actor_id) })
}

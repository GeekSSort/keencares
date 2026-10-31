import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../../../lib/kc-service"
import { HeldBodyType } from "../validators"

/** GET /admin/kc/counter/held — sales put aside at any till, oldest first. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const rows = await kc(req.scope).listHeldSales({}, { order: { created_at: "ASC" }, take: 50 })
  res.json({ held: rows.map((r) => ({ id: r.id, at: new Date(r.created_at).getTime(), ...(r.data as object) })) })
}

/** POST /admin/kc/counter/held { lines, phone, discount, promo } — put a sale aside. */
export async function POST(req: AuthenticatedMedusaRequest<HeldBodyType>, res: MedusaResponse) {
  const row = await kc(req.scope).createHeldSales({ data: req.validatedBody, created_by: req.auth_context?.actor_id ?? null })
  res.status(201).json({ id: row.id })
}

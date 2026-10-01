import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { boughtTogether } from "../../../../../../lib/reviews"

/** Products customers bought in the same order as this one (+ units sold). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await boughtTogether(req.scope, req.params.id))
}

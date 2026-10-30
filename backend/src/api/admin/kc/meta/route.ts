import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { metaView, saveMeta } from "../../../../lib/meta-ads"
import { MetaBodyType } from "./validators"

/** GET /admin/kc/meta — whether Meta is connected, the account and the taka rate. Never the token. Owner only. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await metaView(req.scope))
}

/** POST /admin/kc/meta — save the ad account, token and rate (or clear them); the next report uses them. */
export async function POST(req: MedusaRequest<MetaBodyType>, res: MedusaResponse) {
  const changed = await saveMeta(req.scope, req.validatedBody)
  // names only: the history must never hold a token
  if (changed.length) await record(req, "meta.edit", "Meta ads connection", changed.join(", "))
  res.json(await metaView(req.scope))
}

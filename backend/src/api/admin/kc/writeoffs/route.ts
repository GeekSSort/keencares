import type { AuthenticatedMedusaRequest, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record, tk } from "../../../../lib/activity"
import { listWriteOffs, writeOff } from "../../../../lib/writeoffs"
import { onceByKey } from "../../../../lib/once"
import { WriteOffBodyType } from "./validators"

/** GET /admin/kc/writeoffs — stock written off in the last 30 days and what it cost. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await listWriteOffs(req.scope))
}

/** POST /admin/kc/writeoffs — take damaged, expired or missing pieces off the shelf and record the loss. */
export async function POST(req: AuthenticatedMedusaRequest<WriteOffBodyType>, res: MedusaResponse) {
  const { request_key, ...body } = req.validatedBody
  const { value: row, again } = await onceByKey(request_key, () => writeOff(req.scope, body, req.auth_context?.actor_id))
  if (again) return res.status(200).json({ writeoff: row })
  await record(req, "stock.writeoff", row.title, `${row.quantity} written off (${row.reason.replace("_", " ")}); loss ${tk(row.loss)}`)
  res.status(201).json({ writeoff: row })
}

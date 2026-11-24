import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { reportError, routeKey } from "../../../../lib/error-alerts"
import { ClientErrorBodyType } from "./validators"

/**
 * POST /store/kc/client-error: the storefront's error screen tells the shop that a page broke, and the owner hears about it on Telegram
 * (de-duplicated and capped: see lib/error-alerts.ts). Public, so it is rate-limited per IP; it stores nothing and answers 204 whatever happens.
 */
export async function POST(req: MedusaRequest<ClientErrorBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  await reportError({ kind: "page", where: routeKey(b.path), detail: b.message || (b.digest ? `digest ${b.digest}` : undefined) })
  res.status(204).end()
}

import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { isPrivateKey } from "../../../lib/private-files"
import { accessOf } from "../../../lib/roles"

// what the exports write (the customer export offers CSV or JSON)
const TYPES: Record<string, string> = { csv: "text/csv; charset=utf-8", json: "application/json; charset=utf-8" }

/**
 * The download link in the admin's bell (an export). Public files are served before this route is reached; what arrives here
 * is a private file, and only the owner gets it (the sign-in check is in api/middlewares.ts).
 */
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  if ((await accessOf(req.scope, req.auth_context.actor_id)) !== "owner") {
    return void res.status(403).json({ type: "not_allowed", message: "Only the owner can download this file." })
  }
  const { key } = req.params
  const gone = () => void res.status(404).json({ type: "not_found", message: "This file is no longer there. Export it again." })
  if (!isPrivateKey(key)) return gone()
  let file: Buffer
  try {
    file = await req.scope.resolve(Modules.FILE).getAsBuffer(key)
  } catch {
    return gone()
  }
  res.setHeader("Content-Type", TYPES[key.slice(key.lastIndexOf(".") + 1)] ?? "application/octet-stream")
  res.setHeader("Content-Disposition", `attachment; filename="${key}"`)
  // Cloudflare keeps .csv files by default: these must never be kept anywhere
  res.setHeader("Cache-Control", "private, no-store")
  res.end(file)
}

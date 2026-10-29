import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { currentJob } from "../../../../lib/import-catalogue"

/** GET /admin/kc/import — the import that is running or last finished (null if none since the server started). The page polls it. Owner only. */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  res.json({ job: currentJob() })
}

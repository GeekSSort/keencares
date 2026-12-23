import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { latestDesktopRelease } from "../../../../lib/desktop-release"

/** GET /admin/kc/desktop-app: where to download the desktop app (owner only: not in the cashier's list). */
export async function GET(_req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.json(await latestDesktopRelease())
}

import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { liveBanners } from "../../../lib/banners"

/** GET /store/banners — the banners that are live right now (active and inside their dates), in display order. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ banners: await liveBanners(req.scope) })
}

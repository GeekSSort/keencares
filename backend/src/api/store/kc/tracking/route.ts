import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { publicTracking, trackingConfig } from "../../../../lib/tracking-settings"

/** GET /store/kc/tracking: the shop's tag ids for the website (GTM, GA4, Meta Pixel, Google Ads, Clarity). Never a secret. Read about once a minute. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ tracking: publicTracking(await trackingConfig(req.scope)) })
}

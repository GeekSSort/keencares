import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { adHealth } from "../../../../lib/ad-events"
import { dhakaDay } from "../../../../lib/dates"
import { saveTracking, trackingAdminView } from "../../../../lib/tracking-settings"
import type { TrackingBodyType } from "./validators"

/** GET /admin/kc/tracking: the shop's tags as the owner set them (secrets only as "saved" / "env" / "none") and how the server's sending has gone. Owner only. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ tracking: await trackingAdminView(req.scope), health: adHealth() })
}

export async function POST(req: MedusaRequest<TrackingBodyType>, res: MedusaResponse) {
  const { tracking, changed } = await saveTracking(req.scope, req.validatedBody, dhakaDay(new Date()))
  // which boxes changed, never their values (a token is a password)
  if (changed.length) await record(req, "tracking.change", "Ads and analytics tags changed", changed.join(", "))
  res.json({ tracking, health: adHealth() })
}

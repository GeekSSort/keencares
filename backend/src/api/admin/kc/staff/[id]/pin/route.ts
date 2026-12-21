import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../../lib/activity"
import { removePin, setPin } from "../../../../../../lib/staff-pin"
import type { StaffPinBodyType } from "../../validators"

/**
 * POST /admin/kc/staff/:id/pin { pin? }: the owner sets a person's PIN for the till computers' lock screen
 * (lib/staff-pin.ts). With no PIN one is made and returned once, to be read out. Owner only (cashierGuard).
 */
export async function POST(req: MedusaRequest<StaffPinBodyType>, res: MedusaResponse) {
  const { email, pin } = await setPin(req.scope, req.params.id, req.validatedBody.pin || null)
  await record(req, "staff.pin", `Login ${email}`, pin ? "PIN made" : "PIN set")
  res.setHeader("Cache-Control", "no-store")
  res.json({ id: req.params.id, pin })
}

/** DELETE /admin/kc/staff/:id/pin: the person can no longer sign in at a till computer by PIN. */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { email } = await removePin(req.scope, req.params.id)
  await record(req, "staff.pin", `Login ${email}`, "PIN removed")
  res.json({ id: req.params.id, pin: null })
}

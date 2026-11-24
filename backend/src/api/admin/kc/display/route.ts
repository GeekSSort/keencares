import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { getDisplay, saveDisplay } from "../../../../lib/display-settings"
import { DisplayBodyType } from "./validators"

/** GET /admin/kc/display: what the shop window shows (the "% off" sticker over products). Owner only (a cashier cannot reach it: it is not a till route). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ display: await getDisplay(req.scope) })
}

export async function POST(req: MedusaRequest<DisplayBodyType>, res: MedusaResponse) {
  const before = await getDisplay(req.scope)
  const display = await saveDisplay(req.scope, req.validatedBody)
  const word = (b: boolean) => (b ? "shown" : "hidden")
  await record(req, "display.change", "Shop display changed", `"% off" sticker ${word(before.discount_pill)} → ${word(display.discount_pill)}`)
  res.json({ display })
}

import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { getDisplay, saveDisplay } from "../../../../lib/display-settings"
import { DisplayBodyType } from "./validators"

/** GET /admin/kc/display: what the shop window shows (the "% off" sticker, the logo on product pictures, the first slide's picture). Owner only (a cashier cannot reach it: it is not a till route). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ display: await getDisplay(req.scope) })
}

export async function POST(req: MedusaRequest<DisplayBodyType>, res: MedusaResponse) {
  const before = await getDisplay(req.scope)
  const display = await saveDisplay(req.scope, req.validatedBody)
  const word = (b: boolean) => (b ? "shown" : "hidden")
  const changes: string[] = []
  if (before.discount_pill !== display.discount_pill) changes.push(`"% off" sticker ${word(before.discount_pill)} → ${word(display.discount_pill)}`)
  if (before.photo_mark !== display.photo_mark) changes.push(`logo on product pictures ${word(before.photo_mark)} → ${word(display.photo_mark)}`)
  if (before.hero_image !== display.hero_image) changes.push(`first slide picture ${before.hero_image ? "changed" : "added"}${display.hero_image ? "" : " (removed)"}`)
  if (changes.length) await record(req, "display.change", "Shop display changed", changes.join("; "))
  res.json({ display })
}

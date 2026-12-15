import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../lib/activity"
import { kc } from "../../../../../lib/kc-service"
import { cleanIds, freeHandle } from "../../../../../lib/offers"
import { offerFields, OfferUpdateBodyType } from "../validators"

// POST /admin/kc/offers/:id — change a page (only the fields sent); a new address must not be another page's
export async function POST(req: MedusaRequest<OfferUpdateBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  const before = await kc(req.scope).retrieveOfferPage(req.params.id)
  let handle: string | undefined
  if (b.handle && b.handle !== before.handle) {
    const taken = ((await kc(req.scope).listOfferPages({}, { select: ["id", "handle"], take: 1000 })) as { id: string; handle: string }[]).filter((o) => o.id !== before.id).map((o) => o.handle)
    handle = freeHandle(b.handle, taken)
  }
  const offer = await kc(req.scope).updateOfferPages({
    id: req.params.id,
    ...offerFields(b),
    ...(handle ? { handle } : { handle: before.handle }),
    ...(b.product_ids ? { product_ids: cleanIds(b.product_ids) } : {}),
  } as any)
  await record(req, "offer.change", `Offer page “${offer.title}” changed`, `changed: ${Object.keys(b).join(", ")}`)
  res.json({ offer })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const before = await kc(req.scope).retrieveOfferPage(req.params.id).catch(() => null)
  await kc(req.scope).deleteOfferPages(req.params.id)
  if (before) await record(req, "offer.delete", `Offer page “${before.title}” deleted`, `/offers/${before.handle}`)
  res.json({ id: req.params.id, object: "offer_page", deleted: true })
}

import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { kc } from "../../../../lib/kc-service"
import { storefrontUrl } from "../../../../lib/urls"
import { cleanIds, freeHandle, offerHandle } from "../../../../lib/offers"
import { offerFields, OfferBodyType } from "./validators"

// GET /admin/kc/offers — every offer page, newest first
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const offers = await kc(req.scope).listOfferPages({}, { order: { created_at: "DESC" }, take: 500 })
  res.json({ offers, shop_url: storefrontUrl() })
}

// POST /admin/kc/offers — a new page; its address is made from the title and never clashes with another page's
export async function POST(req: MedusaRequest<OfferBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  const taken = ((await kc(req.scope).listOfferPages({}, { select: ["handle"], take: 1000 })) as { handle: string }[]).map((o) => o.handle)
  const handle = freeHandle(b.handle || offerHandle(b.title), taken)
  const offer = await kc(req.scope).createOfferPages({ ...offerFields(b), handle, product_ids: cleanIds(b.product_ids) } as any)
  await record(req, "offer.add", `Offer page “${offer.title}” made`, `/offers/${handle}, ${cleanIds(b.product_ids).length} products`)
  res.status(201).json({ offer })
}

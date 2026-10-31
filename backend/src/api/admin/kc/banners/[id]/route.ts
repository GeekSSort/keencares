import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../../../lib/kc-service"
import { bannerFields, BannerUpdateBodyType } from "../validators"

export async function POST(req: MedusaRequest<BannerUpdateBodyType>, res: MedusaResponse) {
  const banner = await kc(req.scope).updateBanners({ id: req.params.id, ...bannerFields(req.validatedBody) } as any)
  res.json({ banner })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  await kc(req.scope).deleteBanners(req.params.id)
  res.json({ id: req.params.id, object: "banner", deleted: true })
}

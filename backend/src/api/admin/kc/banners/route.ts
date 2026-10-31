import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../../lib/kc-service"
import { bannerFields, BannerBodyType } from "./validators"

// GET /admin/kc/banners — every banner, in display order
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const banners = await kc(req.scope).listBanners({}, { order: { rank: "ASC", created_at: "DESC" }, take: 200 })
  res.json({ banners })
}

// POST /admin/kc/banners
export async function POST(req: MedusaRequest<BannerBodyType>, res: MedusaResponse) {
  const banner = await kc(req.scope).createBanners(bannerFields(req.validatedBody) as any)
  res.status(201).json({ banner })
}

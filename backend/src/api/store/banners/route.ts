import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../lib/kc-service"

/** GET /store/banners — the banners that are live right now (active and inside their dates), in display order. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const now = Date.now()
  const rows = await kc(req.scope).listBanners({ active: true }, { order: { rank: "ASC", created_at: "DESC" }, take: 100 })
  const banners = rows
    .filter((b: any) => (!b.starts_at || new Date(b.starts_at).getTime() <= now) && (!b.ends_at || new Date(b.ends_at).getTime() >= now))
    .map((b: any) => ({ id: b.id, title: b.title, image: b.image, image_mobile: b.image_mobile, link: b.link, placement: b.placement }))
  res.json({ banners })
}

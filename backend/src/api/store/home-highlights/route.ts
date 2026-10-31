import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { publicReview } from "../../../lib/reviews"
import { kc } from "../../../lib/kc-service"

type ProductRow = { id: string; title: string; handle: string; thumbnail: string | null; metadata?: Record<string, any> | null }

/** GET /store/home-highlights — newest 4-5 star reviews and newest product videos, for the home page carousels. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const db = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any
  const live = () => db("product").whereNull("deleted_at").where("status", "published")

  const rows = await kc(req.scope).listReviews({ status: "published", rating: [4, 5] }, { order: { created_at: "DESC" }, take: 40 })
  const written = rows.filter((r: any) => (r.body || "").trim().length >= 20)
  const ids = [...new Set(written.map((r: any) => r.product_id))]
  const products: ProductRow[] = ids.length ? await live().select("id", "title", "handle", "thumbnail").whereIn("id", ids) : []
  const byId = new Map(products.map((p) => [p.id, p]))
  // a review of a product that is no longer on sale is dropped
  const reviews = written
    .filter((r: any) => byId.has(r.product_id))
    .slice(0, 12)
    .map((r: any) => ({ ...publicReview(r), product: byId.get(r.product_id) }))

  const withVideos: ProductRow[] = await live()
    .select("id", "title", "handle", "thumbnail", "metadata")
    .whereRaw("jsonb_typeof(metadata->'kc_videos') = 'array' and jsonb_array_length(metadata->'kc_videos') > 0")
    .whereRaw("coalesce(metadata->>'kc_restricted', 'false') <> 'true'")
    .orderBy("updated_at", "desc")
    .limit(12)
  const videos = withVideos.map((p) => ({
    product: { id: p.id, title: p.title, handle: p.handle, thumbnail: p.thumbnail },
    video: (p.metadata!.kc_videos as { url: string; title?: string }[])[0],
  }))

  res.json({ reviews, videos })
}

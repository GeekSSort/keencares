import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { backendUrl } from "../../../lib/urls"
import { normalizeBdPhone } from "../../../lib/phone"
import { publicReview, purchaseByPhone, summaries } from "../../../lib/reviews"
import { kc } from "../../../lib/kc-service"
import { ReviewBodyType } from "./validators"

/** GET /store/reviews?product_id=&rating=&with_photos=true&sort=recent|helpful|high|low&limit=&offset= */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  if (!q.product_id) return res.status(400).json({ message: "product_id is required" })
  const limit = Math.min(Number(q.limit) || 10, 50)
  const offset = Number(q.offset) || 0
  const filters: Record<string, any> = { product_id: q.product_id, status: "published" }
  if (q.rating) filters.rating = Number(q.rating)
  const order: Record<string, "ASC" | "DESC"> =
    q.sort === "helpful" ? { helpful: "DESC", created_at: "DESC" }
    : q.sort === "high" ? { rating: "DESC", created_at: "DESC" }
    : q.sort === "low" ? { rating: "ASC", created_at: "DESC" }
    : { created_at: "DESC" }

  const service = kc(req.scope)
  let [rows, count] = await service.listAndCountReviews(filters, { order, take: q.with_photos === "true" ? 500 : limit, skip: q.with_photos === "true" ? 0 : offset })
  if (q.with_photos === "true") {
    const withPhotos = rows.filter((r: any) => (r.images || []).length)
    count = withPhotos.length
    rows = withPhotos.slice(offset, offset + limit)
  }
  // Customer photo strip: newest 24 photos across all published reviews
  const photoRows = await service.listReviews({ product_id: q.product_id, status: "published" }, { order: { created_at: "DESC" }, take: 200 })
  const photos = photoRows
    .flatMap((r: any) => (r.images || []).map((url: string) => ({ url, review_id: r.id, rating: r.rating, name: r.name })))
    .slice(0, 24)
  const summary = (await summaries(req.scope, [q.product_id]))[q.product_id] || {
    average: 0, count: 0, histogram: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, photos: 0,
  }
  res.json({ reviews: rows.map(publicReview), count, summary, photos })
}

/** POST /store/reviews — verified buyers go live immediately, everyone else is moderated. */
export async function POST(req: MedusaRequest<ReviewBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  // a signed-in customer's own account phone wins over whatever was typed: it's the only phone we trust for a verified badge
  const actor = (req as any).auth_context
  const signedIn = actor?.actor_type === "customer" && actor.actor_id
    ? await req.scope.resolve(Modules.CUSTOMER).retrieveCustomer(actor.actor_id).catch(() => null)
    : null
  const phone = normalizeBdPhone(signedIn?.phone || b.phone)
  if (!phone) return res.status(400).json({ message: "Please enter a valid Bangladeshi mobile number" })
  const service = kc(req.scope)
  const already = await service.listReviews({ product_id: b.product_id, phone }, { take: 5 })
  if (already.length >= 2) return res.status(400).json({ message: "You've already reviewed this product" })

  // only accept photos that were uploaded to this store's own /static (not "…/static/" on any host)
  const prefix = backendUrl() + "/static/"
  const images = (b.images || []).filter((u) => typeof u === "string" && u.startsWith(prefix))
  // verified + auto-publish only when the signed-in customer themselves bought it; guests/anonymous are always moderated (no purchase-oracle leak)
  const purchase = signedIn ? await purchaseByPhone(req.scope, phone, b.product_id) : null
  const review = await service.createReviews({
    product_id: b.product_id,
    name: b.name,
    phone,
    rating: b.rating,
    title: b.title || null,
    body: b.body,
    images,
    verified: !!purchase,
    order_id: purchase?.order_id ?? null,
    customer_id: purchase?.customer_id ?? null,
    status: purchase ? "published" : "pending",
  } as any)
  res.json({ review: publicReview(review), published: review.status === "published" })
}

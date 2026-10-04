"use server"

import { friendlyError } from "@lib/util/friendly-error"
import { sdk } from "@lib/config"
import { revalidateTag } from "next/cache"
import { getT } from "@lib/i18n/server"

export type Review = {
  id: string
  name: string
  rating: number
  title: string | null
  body: string | null
  images: string[]
  helpful: number
  verified: boolean
  reply: string | null
  created_at: string
}
export type ReviewSummary = {
  average: number
  count: number
  histogram: Record<"1" | "2" | "3" | "4" | "5", number>
  photos: number
}
export type ReviewPhoto = { url: string; review_id: string; rating: number; name: string }
export type ReviewPage = { reviews: Review[]; count: number; summary: ReviewSummary; photos: ReviewPhoto[] }

const EMPTY: ReviewPage = {
  reviews: [],
  count: 0,
  summary: { average: 0, count: 0, histogram: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as any, photos: 0 },
  photos: [],
}

export async function getReviews(
  productId: string,
  opts: { limit?: number; offset?: number; rating?: number; with_photos?: boolean; sort?: string } = {},
  fresh = false
): Promise<ReviewPage> {
  return sdk.client
    .fetch<ReviewPage>("/store/reviews", {
      query: {
        product_id: productId,
        limit: opts.limit ?? 5,
        offset: opts.offset ?? 0,
        ...(opts.rating ? { rating: opts.rating } : {}),
        ...(opts.with_photos ? { with_photos: "true" } : {}),
        ...(opts.sort ? { sort: opts.sort } : {}),
      },
      ...(fresh ? { cache: "no-store" } : { next: { revalidate: 120, tags: [`reviews-${productId}`] }, cache: "force-cache" }),
    })
    .catch(() => EMPTY)
}

export async function getRatingSummaries(productIds: string[]): Promise<Record<string, { average: number; count: number }>> {
  if (!productIds.length) return {}
  return sdk.client
    .fetch<{ summaries: Record<string, { average: number; count: number }> }>("/store/reviews/summary", {
      query: { product_ids: productIds.join(",") },
      next: { revalidate: 300, tags: ["reviews"] },
      cache: "force-cache",
    })
    .then((r) => r.summaries)
    .catch(() => ({}))
}

export async function getBoughtTogether(productId: string) {
  return sdk.client
    .fetch<{ product_ids: string[]; sold: number }>(`/store/kc/products/${productId}/together`, {
      next: { revalidate: 600, tags: [`together-${productId}`] },
      cache: "force-cache",
    })
    .catch(() => ({ product_ids: [] as string[], sold: 0 }))
}

/** Photos arrive already shrunk in the browser; forward them to the store's upload endpoint. */
export async function uploadReviewPhotos(form: FormData) {
  const files = form.getAll("files").filter((f): f is File => f instanceof File).slice(0, 4)
  if (!files.length) return { urls: [] as string[], error: null as string | null }
  const body = new FormData()
  files.forEach((f) => body.append("files", f, f.name))
  const base = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
  const res = await fetch(`${base}/store/reviews/uploads`, {
    method: "POST",
    body,
    headers: { "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || "" },
  })
  const json: any = await res.json().catch(() => ({}))
  if (!res.ok) return { urls: [], error: json.message || (await getT())("Photo upload failed", "ছবি আপলোড হয়নি") }
  return { urls: (json.files || []).map((f: any) => f.url as string), error: null }
}

export async function submitReview(input: {
  product_id: string
  name: string
  phone: string
  rating: number
  title?: string
  body: string
  images?: string[]
}) {
  try {
    const r = await sdk.client.fetch<{ review: Review; published: boolean }>("/store/reviews", { method: "POST", body: input })
    if (r.published) revalidateTag(`reviews-${input.product_id}`, { expire: 0 })
    return { ok: true, published: r.published, review: r.review, error: null as string | null }
  } catch (e: any) {
    return { ok: false, published: false, review: null, error: e?.message || (await getT())("Couldn't post your review", "রিভিউ পাঠানো যায়নি") }
  }
}

export async function markHelpful(reviewId: string) {
  return sdk.client
    .fetch<{ helpful: number }>(`/store/reviews/${reviewId}/helpful`, { method: "POST" })
    .then((r) => r.helpful)
    .catch(() => null)
}

export async function createStockAlert(input: { product_id: string; variant_id?: string; phone: string }) {
  try {
    await sdk.client.fetch("/store/stock-alerts", { method: "POST", body: input })
    return { ok: true, error: null as string | null }
  } catch (e: any) {
    return { ok: false, error: friendlyError(e?.message || "", (await getT())("Please try again", "আবার চেষ্টা করুন"), await getT()) }
  }
}

import { NextRequest } from "next/server"
import { getOrderAccessHeaders } from "@lib/data/cookies"

/** Printable / downloadable invoice for customers (rendered by the backend). */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  const base = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
  const res = await fetch(`${base}/store/kc/orders/${encodeURIComponent(id)}/invoice`, {
    headers: { ...(await getOrderAccessHeaders(id)), "x-publishable-api-key": process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || "" },
    cache: "no-store",
  })
  return new Response(await res.text(), {
    status: res.status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store", "x-robots-tag": "noindex" },
  })
}

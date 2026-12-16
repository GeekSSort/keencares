import { searchProducts } from "@lib/data/search"

/**
 * GET /api/search?q=<words>&cc=<country>: the search box's rows as JSON (see lib/data/search.ts). A plain GET instead of a server action, so
 * the box can call off a search the shopper has typed past and several can be in flight at once. The answer is the same for everyone (no
 * cookie, no person), so the browser may keep it for a minute: going back over a word is instant. Outside `proxy.ts` (`/api` is excluded).
 */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams
  const q = (params.get("q") || "").slice(0, 200)
  const cc = (params.get("cc") || process.env.NEXT_PUBLIC_DEFAULT_REGION || "bd").toLowerCase()
  if (!/^[a-z]{2}$/.test(cc)) return Response.json({ hits: [] }, { status: 400 })
  try {
    const hits = await searchProducts(q, cc)
    return Response.json({ hits }, { headers: { "cache-control": "public, max-age=60", "x-robots-tag": "noindex" } })
  } catch {
    return Response.json({ hits: [], error: true }, { status: 503, headers: { "cache-control": "no-store" } })
  }
}

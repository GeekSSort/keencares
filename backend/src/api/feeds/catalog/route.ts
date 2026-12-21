import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { catalogFeed } from "../../../lib/catalog-feed"

/**
 * GET /feeds/catalog: the product feed (CSV) for Meta Commerce Manager and Google Merchant Center (lib/catalog-feed.ts). Public product
 * data only, the same as the website shows; both platforms fetch it on a schedule (every hour or day). Built at most every 30 minutes.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  try {
    const { csv, count } = await catalogFeed(req.scope)
    res.setHeader("content-type", "text/csv; charset=utf-8")
    res.setHeader("content-disposition", 'inline; filename="keencares-catalog.csv"')
    res.setHeader("cache-control", "public, max-age=900")
    res.setHeader("x-kc-feed-rows", String(count))
    res.send(csv)
  } catch (e: any) {
    req.scope.resolve("logger").warn(`[feed] ${e.message}`)
    res.status(503).json({ message: "The feed is not available right now" })
  }
}

import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { validGtin } from "../../../../../lib/feed-text"
import { googleCsv, onGoogle } from "../../../../../lib/google-ready"
import { graphAll } from "../../../../../lib/read-all"
import { storefrontUrl } from "../../../../../lib/urls"
import { websiteShows } from "../../../../../lib/website"

/** GET /admin/kc/stock/google: every product on the website and what it still lacks for Google, as a CSV (lib/google-ready.ts). Owner only; changes nothing. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const shows = await websiteShows(req.scope)
  const { data } = await graphAll(req.scope.resolve(ContainerRegistrationKeys.QUERY), {
    entity: "product",
    fields: ["id", "handle", "title", "description", "collection.title", "sales_channels.id", "variants.barcode", "variants.ean", "variants.upc"],
    filters: { status: "published" },
  })
  const products = (data as any[]).filter((p) => shows(p) && onGoogle(p)).map((p) => ({
    id: p.id, handle: p.handle, title: p.title, description: p.description, brand: p.collection?.title,
    barcode: (p.variants || []).some((v: any) => !!validGtin(v.ean, v.upc, v.barcode)),
  }))
  res.setHeader("content-type", "text/csv; charset=utf-8")
  res.setHeader("content-disposition", `attachment; filename="ready-for-google-${new Date().toISOString().slice(0, 10)}.csv"`)
  res.setHeader("cache-control", "private, no-store")
  res.send("\ufeff" + googleCsv(products, storefrontUrl())) // the mark makes Excel read Bangla names correctly
}

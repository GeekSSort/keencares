import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { adminProductMatches } from "../../../../lib/admin-product-search"
import { mergeIds } from "../../../../lib/search-engine"

/**
 * GET /admin/kc/product-search?q= : the products that match a search, best first, for the admin's pickers that filter a list already
 * loaded in the browser (offer pages, categories, brands, ad pages). `ids` is null when the search engine is off or found nothing: the
 * picker then keeps its own plain match, so a missing engine changes nothing. Owner only (not a till route).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = String((req.query as Record<string, string>).q || "").trim().slice(0, 100)
  const found = q ? await adminProductMatches(req.scope, q) : null
  res.setHeader("Cache-Control", "private, max-age=30")
  res.json({ ids: found ? mergeIds(found.hits, found.plain, 200) : null })
}

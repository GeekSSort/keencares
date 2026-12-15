import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { adPageByHandle, publicAdPage } from "../../../../../lib/ad-pages"

// GET /store/kc/ad-pages/:handle: a page that is on, with its packs and points. A page that is off answers its title and `active: false`
// (an ad still running shows "this offer has ended"); an unknown address is a 404.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const page = await adPageByHandle(req.scope, req.params.handle)
  if (!page) return res.status(404).json({ message: "Not found" })
  if (!page.active) return res.json({ ad_page: { title: page.title, handle: page.handle, active: false } })
  res.json({ ad_page: { ...publicAdPage(page), active: true } })
}

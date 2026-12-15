import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../../lib/kc-service"
import { leadIsQuiet } from "../../../../lib/ad-pages"

// GET /admin/kc/ad-leads: people who typed their number on an ad page and did not order (quiet for 10 minutes), newest first, last 30 days.
// ?status=called|dropped lists the ones staff already dealt with.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const status = ["called", "dropped"].includes(String(req.query.status)) ? String(req.query.status) : "open"
  const since = new Date(Date.now() - 30 * 86_400_000)
  const [leads, pages] = await Promise.all([
    kc(req.scope).listAdLeads({ status, updated_at: { $gte: since } } as any, { order: { updated_at: "DESC" }, take: 1000 }),
    kc(req.scope).listAdPages({}, { select: ["id", "title", "handle"], take: 1000 }),
  ])
  const byId = Object.fromEntries((pages as any[]).map((p) => [p.id, p]))
  res.json({
    leads: (leads as any[])
      .filter((l) => status !== "open" || leadIsQuiet(l.updated_at))
      .map((l) => ({ ...l, page: byId[l.ad_page_id] ? { title: byId[l.ad_page_id].title, handle: byId[l.ad_page_id].handle } : null })),
  })
}

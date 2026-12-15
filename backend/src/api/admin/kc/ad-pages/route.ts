import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { record } from "../../../../lib/activity"
import { kc } from "../../../../lib/kc-service"
import { storefrontUrl } from "../../../../lib/urls"
import { adHandle, adPageOrders, freeAdHandle, leadIsQuiet, pageResults } from "../../../../lib/ad-pages"
import { adPageFields, AdPageBodyType } from "./validators"

// GET /admin/kc/ad-pages: every ad page, newest first, with its visits, orders, sales (90 days) and how many didn't finish
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const [pages, orders, leads] = await Promise.all([
    kc(req.scope).listAdPages({}, { order: { created_at: "DESC" }, take: 500 }),
    adPageOrders(req.scope, 90),
    kc(req.scope).listAdLeads({ status: "open" }, { select: ["id", "ad_page_id", "updated_at"], take: 5000 }),
  ])
  const results = pageResults(orders)
  const open: Record<string, number> = {}
  for (const l of leads as any[]) if (leadIsQuiet(l.updated_at)) open[l.ad_page_id] = (open[l.ad_page_id] || 0) + 1
  res.json({
    shop_url: storefrontUrl(),
    ad_pages: (pages as any[]).map((p) => ({ ...p, orders: results[p.id]?.orders || 0, sales: results[p.id]?.sales || 0, unfinished: open[p.id] || 0 })),
  })
}

// POST /admin/kc/ad-pages: a new page; its address is made from the headline and never clashes with another page's
export async function POST(req: MedusaRequest<AdPageBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  const taken = ((await kc(req.scope).listAdPages({}, { select: ["handle"], take: 1000 })) as { handle: string }[]).map((o) => o.handle)
  let productHandle = ""
  if (!b.handle && !adHandle(b.title).replace(/^page$/, "")) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({ entity: "product", fields: ["handle"], filters: { id: b.product_id } })
    productHandle = data[0]?.handle || ""
  }
  const handle = freeAdHandle(b.handle || adHandle(b.title, productHandle), taken)
  const page = await kc(req.scope).createAdPages({ ...adPageFields(b), handle } as any)
  await record(req, "adpage.add", `Ad page “${page.title}” made`, `/lp/${handle}`)
  res.status(201).json({ ad_page: page })
}

import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../../lib/activity"
import { kc } from "../../../../../lib/kc-service"
import { freeAdHandle } from "../../../../../lib/ad-pages"
import { adPageFields, AdPageUpdateBodyType } from "../validators"

// POST /admin/kc/ad-pages/:id: change a page (only the fields sent). The address is kept unless a new one is sent: ads already point at it.
export async function POST(req: MedusaRequest<AdPageUpdateBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  const before = await kc(req.scope).retrieveAdPage(req.params.id)
  let handle = before.handle
  if (b.handle && b.handle !== before.handle) {
    const taken = ((await kc(req.scope).listAdPages({}, { select: ["id", "handle"], take: 1000 })) as { id: string; handle: string }[]).filter((o) => o.id !== before.id).map((o) => o.handle)
    handle = freeAdHandle(b.handle, taken)
  }
  const page = await kc(req.scope).updateAdPages({ id: req.params.id, ...adPageFields(b), handle } as any)
  await record(req, "adpage.change", `Ad page “${page.title}” changed`, `changed: ${Object.keys(b).join(", ")}`)
  res.json({ ad_page: page })
}

// DELETE /admin/kc/ad-pages/:id: the page goes (an ad still pointing at it shows "page not found"; switching it off says the offer ended); its orders stay
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const before = await kc(req.scope).retrieveAdPage(req.params.id).catch(() => null)
  await kc(req.scope).deleteAdPages(req.params.id)
  if (before) await record(req, "adpage.delete", `Ad page “${before.title}” deleted`, `/lp/${before.handle}`)
  res.json({ id: req.params.id, object: "ad_page", deleted: true })
}

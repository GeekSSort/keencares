import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { AD_MAX_QTY, adPageByHandle, adPhone } from "../../../../../../lib/ad-pages"
import { kc } from "../../../../../../lib/kc-service"

/**
 * POST /store/kc/ad-pages/:handle/lead { phone, name, district, address, qty } keeps what a shopper typed on a page's order form once the
 * number is a valid mobile number, so staff can call if no order follows (the form says so). One row per page and number, updated as they
 * type; a row that already ordered is left alone. Always answers 204, so it tells a caller nothing.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const b = (req.body || {}) as Record<string, unknown>
  const phone = adPhone(typeof b.phone === "string" ? b.phone : "")
  const page = phone ? await adPageByHandle(req.scope, req.params.handle) : null
  if (!phone || !page || !page.active) return res.status(204).send()
  const text = (v: unknown, n: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, n) : null)
  const fields = { name: text(b.name, 80), district: text(b.district, 60), address: text(b.address, 250), qty: Math.min(AD_MAX_QTY, Math.max(1, Math.floor(Number(b.qty) || 1))) }
  const [row] = (await kc(req.scope).listAdLeads({ ad_page_id: page.id, phone }, { order: { created_at: "DESC" }, take: 1 })) as any[]
  if (!row) await kc(req.scope).createAdLeads({ ad_page_id: page.id, phone, ...fields } as any)
  // an old "called" or "dropped" row is opened again: they came back and tried once more
  else if (row.status !== "ordered") await kc(req.scope).updateAdLeads({ id: row.id, ...fields, status: "open" } as any)
  res.status(204).send()
}

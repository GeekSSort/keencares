import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { readRows } from "../../../../lib/read-all"
import { record } from "../../../../lib/activity"
import { byPhone, getLoyalty, saveLoyalty, voucherTaka } from "../../../../lib/loyalty"
import { kc } from "../../../../lib/kc-service"
import { LoyaltyBodyType } from "./validators"

const say = (s: Awaited<ReturnType<typeof getLoyalty>>) => `${s.on ? "on" : "off"} · 1 pt / ৳${s.earn_per_taka} · 1 pt = ৳${s.point_taka} · from ${s.min_redeem} pts · since ${s.since}`

/** GET /admin/kc/loyalty — the settings, every phone's balance and the latest ledger rows. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const settings = await getLoyalty(req.scope)
  const entries = (await readRows((skip, take) => kc(req.scope).listLoyaltyEntries({}, { order: { created_at: "DESC", id: "DESC" }, skip, take }))) as any[]
  const customers = byPhone(entries)
    .map((c) => ({ ...c, value: voucherTaka(c.points, settings) }))
    .filter((c) => c.points > 0)
  res.json({
    settings,
    summary: {
      customers: customers.length,
      points: customers.reduce((s, c) => s + c.points, 0),
      taka: customers.reduce((s, c) => s + (voucherTaka(c.points, settings) ?? 0), 0),
    },
    customers,
    recent: entries.slice(0, 60),
  })
}

/** POST /admin/kc/loyalty — save the rules of the programme. Owner only (cashiers are kept to the till). */
export async function POST(req: MedusaRequest<LoyaltyBodyType>, res: MedusaResponse) {
  const before = await getLoyalty(req.scope)
  const settings = await saveLoyalty(req.scope, req.validatedBody)
  await record(req, "loyalty.settings", "Loyalty settings changed", `${say(before)} → ${say(settings)}`)
  res.json({ settings })
}

import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { dhakaDay } from "../../../../lib/bd"
import { monthReport } from "../../../../lib/report"

/** GET /admin/kc/report?month=YYYY-MM — one month of the shop's books as a spreadsheet (CSV). Owner only. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const asked = String(req.query.month || "")
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : dhakaDay(new Date()).slice(0, 7)
  res.setHeader("Content-Type", "text/csv; charset=utf-8")
  res.setHeader("Content-Disposition", `attachment; filename="keencares-${month}.csv"`)
  res.setHeader("Cache-Control", "no-store")
  res.send(await monthReport(req.scope, month))
}

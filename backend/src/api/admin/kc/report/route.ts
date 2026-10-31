import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { dhakaDay } from "../../../../lib/dates"
import { monthBooks, monthReport } from "../../../../lib/report"
import { reportWorkbook } from "../../../../lib/report-xlsx"

/**
 * GET /admin/kc/report?month=YYYY-MM[&format=csv] — one month of the shop's books. An Excel workbook (colour coded, one
 * sheet per table) unless `format=csv`, which is the same figures as one plain CSV. Owner only.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const asked = String(req.query.month || "")
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(asked) ? asked : dhakaDay(new Date()).slice(0, 7)
  res.setHeader("Cache-Control", "no-store")
  if (req.query.format === "csv") {
    res.setHeader("Content-Type", "text/csv; charset=utf-8")
    res.setHeader("Content-Disposition", `attachment; filename="keencares-${month}.csv"`)
    return res.send(await monthReport(req.scope, month))
  }
  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
  res.setHeader("Content-Disposition", `attachment; filename="keencares-${month}.xlsx"`)
  res.send(await reportWorkbook(await monthBooks(req.scope, month)))
}

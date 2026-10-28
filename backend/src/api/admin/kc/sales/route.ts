import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { createSale, describeSale, listSales } from "../../../../lib/sales"
import { SaleBodyType } from "./validators"

// GET /admin/kc/sales — every automatic sale, newest first
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ sales: await listSales(req.scope) })
}

// POST /admin/kc/sales
export async function POST(req: MedusaRequest<SaleBodyType>, res: MedusaResponse) {
  const sale = await createSale(req.scope, req.validatedBody)
  await record(req, "autosale.add", `Automatic sale ${sale.name}`, describeSale(sale))
  res.status(201).json({ sale })
}

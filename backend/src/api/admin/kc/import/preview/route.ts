import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { preview } from "../../../../../lib/import-catalogue"

/** POST /admin/kc/import/preview (multipart, field "file": the Shopify products export CSV) — what would be imported; creates nothing. Owner only. */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const file = (req as any).file as { originalname: string; buffer: Buffer } | undefined
  if (!file) return res.status(400).json({ message: "No file received" })
  res.json(await preview(req.scope, file.originalname, file.buffer.toString("utf8")))
}

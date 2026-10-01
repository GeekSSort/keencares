import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { kc } from "../../../../../lib/reviews"
import { BundleBodyType } from "../validators"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const [bundle] = await kc(req.scope).listBundles({ id: req.params.id }, { take: 1 })
  if (!bundle) return res.status(404).json({ message: "Not found" })
  res.json({ bundle })
}

export async function POST(req: MedusaRequest<Partial<BundleBodyType>>, res: MedusaResponse) {
  const b = req.body || {}
  const patch: Record<string, any> = { id: req.params.id, ...b }
  if ("starts_at" in b) patch.starts_at = b.starts_at ? new Date(b.starts_at) : null
  if ("ends_at" in b) patch.ends_at = b.ends_at ? new Date(b.ends_at) : null
  const bundle = await kc(req.scope).updateBundles(patch as any)
  res.json({ bundle })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  await kc(req.scope).deleteBundles(req.params.id)
  res.json({ id: req.params.id, deleted: true })
}

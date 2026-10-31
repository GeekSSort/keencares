import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { priceBundles, regionFor } from "../../../../lib/bundles"
import { kc } from "../../../../lib/kc-service"
import { slugify } from "../../../../modules/blog/utils"
import { BundleBodyType } from "./validators"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const bundles = await kc(req.scope).listBundles({}, { order: { rank: "ASC", created_at: "DESC" }, take: 200 })
  const region = await regionFor(req.scope)
  const priced = region ? await priceBundles(req.scope, bundles, region) : []
  const byId = Object.fromEntries(priced.map((p) => [p.id, p]))
  res.json({ bundles: bundles.map((b: any) => ({ ...b, priced: byId[b.id] || null })) })
}

export async function POST(req: MedusaRequest<BundleBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  const service = kc(req.scope)
  let handle = slugify(b.handle || b.title) || `bundle-${Date.now()}`
  if ((await service.listBundles({ handle }, { take: 1 })).length) handle = `${handle}-${Date.now().toString(36)}`
  const bundle = await service.createBundles({
    ...b,
    handle,
    starts_at: b.starts_at ? new Date(b.starts_at) : null,
    ends_at: b.ends_at ? new Date(b.ends_at) : null,
  } as any)
  res.json({ bundle })
}

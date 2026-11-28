import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { getDelivery, liveDelivery, saveDelivery } from "../../../../lib/delivery-settings"
import { storefrontUrl } from "../../../../lib/urls"
import { DeliveryBodyType } from "./validators"

const say = (d: { inside_fee: number; outside_fee: number; free_over: number }) =>
  `inside Dhaka ৳${d.inside_fee}, outside ৳${d.outside_fee}, ${d.free_over > 0 ? `free over ৳${d.free_over}` : "no free delivery"}`

const view = async (req: MedusaRequest) => {
  const [live, stored] = await Promise.all([liveDelivery(req.scope), getDelivery(req.scope)])
  return { delivery: { ...live, from_admin: stored.free_over !== null }, shop_url: storefrontUrl() }
}

/** GET /admin/kc/delivery: the charges and free-delivery amount in use, and the shop's own address. Owner only (not a till route). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json(await view(req))
}

export async function POST(req: MedusaRequest<DeliveryBodyType>, res: MedusaResponse) {
  const before = await liveDelivery(req.scope)
  await saveDelivery(req.scope, req.validatedBody)
  const after = await view(req)
  if (say(before) !== say(after.delivery)) await record(req, "delivery.change", "Delivery changed", `${say(before)} → ${say(after.delivery)}`)
  res.json(after)
}

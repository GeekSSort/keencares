import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { record } from "../../../../lib/activity"
import { getShopDetails, saveShopDetails, type ShopDetailKey } from "../../../../lib/shop-details"
import { ShopDetailsBodyType } from "./validators"

/** GET /admin/kc/shop-details: contact details and footer words the owner typed. Owner only (not a till route, so a cashier gets a 403). */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.json({ shop_details: await getShopDetails(req.scope) })
}

export async function POST(req: MedusaRequest<ShopDetailsBodyType>, res: MedusaResponse) {
  const before = await getShopDetails(req.scope)
  const shop_details = await saveShopDetails(req.scope, req.validatedBody)
  const changed = (Object.keys(shop_details) as ShopDetailKey[]).filter((k) => before[k] !== shop_details[k])
  if (changed.length) await record(req, "display.change", "Shop details changed", changed.map((k) => `${k}: "${before[k]}" → "${shop_details[k]}"`).join("; "))
  res.json({ shop_details })
}

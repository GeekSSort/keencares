import { z } from "@medusajs/framework/zod"
import { SHOP_DETAIL_FIELDS, type ShopDetailKey } from "../../../../lib/shop-details"

// every box is optional: a call changes only what it sends, and "" goes back to what the shop already shows
export const ShopDetailsBody = z.object(
  Object.fromEntries((Object.entries(SHOP_DETAIL_FIELDS) as [ShopDetailKey, number][]).map(([k, max]) => [k, z.string().max(max).optional()])) as Record<ShopDetailKey, z.ZodOptional<z.ZodString>>
)
export type ShopDetailsBodyType = z.infer<typeof ShopDetailsBody>

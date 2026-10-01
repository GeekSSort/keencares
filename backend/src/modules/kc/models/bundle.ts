import { model } from "@medusajs/framework/utils"

// A fixed set of products sold together at a discount.
// items: [{ product_id, variant_id, quantity }]
const Bundle = model.define("kc_bundle", {
  id: model.id({ prefix: "bnd" }).primaryKey(),
  title: model.text(),
  handle: model.text().unique(),
  description: model.text().nullable(),
  image: model.text().nullable(),
  items: model.json(),
  // percent: discount_value = % off;  fixed_price: discount_value = bundle price in Taka
  discount_type: model.enum(["percent", "fixed_price"]).default("percent"),
  discount_value: model.number(),
  badge: model.text().nullable(), // e.g. "Best value"
  theme: model.text().default("green"),
  active: model.boolean().default(true),
  rank: model.number().default(0),
  starts_at: model.dateTime().nullable(),
  ends_at: model.dateTime().nullable(),
})
export default Bundle

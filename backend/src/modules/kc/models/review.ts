import { model } from "@medusajs/framework/utils"

// Product review. "verified" = the phone number has an order containing this product.
// Verified reviews go live at once; others wait in Admin > Reviews.
const Review = model.define("kc_review", {
  id: model.id({ prefix: "rev" }).primaryKey(),
  product_id: model.text().index(),
  customer_id: model.text().nullable(),
  order_id: model.text().nullable(),
  phone: model.text().nullable(),
  name: model.text(),
  rating: model.number(),
  title: model.text().nullable(),
  body: model.text().nullable(),
  images: model.json().nullable(), // string[] of image URLs
  helpful: model.number().default(0),
  verified: model.boolean().default(false),
  // Guidelines require reviews to stay unaltered; staff can only approve or hide
  status: model.enum(["pending", "published", "hidden"]).default("pending"),
  reply: model.text().nullable(), // shop's public reply
})
export default Review

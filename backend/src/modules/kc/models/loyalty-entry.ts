import { model } from "@medusajs/framework/utils"

// One loyalty event (Admin > Loyalty). Rows are only ever added; a customer's balance is the
// sum of the points on their rows. The customer is the mobile number, so website orders, guest
// orders and counter sales of one person all land on the same balance (lib/loyalty.ts).
const LoyaltyEntry = model.define("kc_loyalty_entry", {
  id: model.id({ prefix: "loy" }).primaryKey(),
  // the customer: 01XXXXXXXXX
  phone: model.text().index(),
  // the Medusa customer when the number has an account
  customer_id: model.text().nullable(),
  // earn/revoke: the delivered order the points are for; redeem: null (the voucher code says where it went)
  order_id: model.text().nullable(),
  // earn | redeem | adjust
  kind: model.text(),
  // signed: + earned, - spent
  points: model.number(),
  // earn: what the order's products sold for; redeem: the voucher's worth
  taka: model.number().nullable(),
  // redeem: the single-use voucher code created for it
  code: model.text().nullable(),
  // the customer's name when it was known, shown in the admin list
  name: model.text().nullable(),
  note: model.text().nullable(),
  // the staff login for a redeem at the till or an adjustment; null for an automatic award
  actor: model.text().nullable(),
})
export default LoyaltyEntry

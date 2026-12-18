import { model } from "@medusajs/framework/utils"

// Cash taken out of the till drawer to pay something (a supplier, an expense), so "Close the day" expects that much less.
const DrawerPayout = model.define("kc_drawer_payout", {
  id: model.id({ prefix: "payout" }).primaryKey(),
  // whole taka
  amount: model.number(),
  reason: model.text(),
  // the expense or purchase it paid for, so deleting that takes this away too
  ref: model.text().nullable(),
  created_by: model.text().nullable(),
})
export default DrawerPayout

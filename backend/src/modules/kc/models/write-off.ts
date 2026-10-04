import { model } from "@medusajs/framework/utils"

// Stock thrown away or gone missing (damaged, expired, lost, used by the shop), entered on Admin > Inventory.
// Saving one lowers the shelf count; its cost (quantity x cost) comes off net profit like an expense.
const WriteOff = model.define("kc_writeoff", {
  id: model.id({ prefix: "wo" }).primaryKey(),
  variant_id: model.text().index(),
  title: model.text(),
  quantity: model.number(),
  // what one piece cost the shop at the time; null when the product had no cost price
  cost: model.float().nullable(),
  // one of WRITEOFF_REASONS in lib/writeoffs.ts
  reason: model.text(),
  // Dhaka calendar day "YYYY-MM-DD"
  day: model.text().index(),
  note: model.text().nullable(),
  created_by: model.text().nullable(),
})
export default WriteOff

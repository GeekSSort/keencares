import { model } from "@medusajs/framework/utils"

// One count of the cash drawer (Counter sale > Close the day). Each closing covers the cash that came in and went
// out since the closing before it, so nothing is missed or counted twice.
const CashClosing = model.define("kc_cash_closing", {
  id: model.id({ prefix: "cash" }).primaryKey(),
  // Dhaka calendar day "YYYY-MM-DD" the drawer was counted on
  day: model.text().index(),
  // what was left in the drawer by the closing before this one
  opening: model.number().default(0),
  cash_sales: model.number().default(0),
  cash_refunds: model.number().default(0),
  // cash paid out of the drawer (suppliers, expenses)
  paid_out: model.number().default(0),
  // opening + cash_sales - cash_refunds - paid_out
  expected: model.number().default(0),
  // what the cashier actually counted; difference = counted - expected (negative = short)
  counted: model.number(),
  difference: model.number().default(0),
  // left in the drawer for the next day; the rest was taken out
  carried: model.number().default(0),
  note: model.text().nullable(),
  closed_by: model.text().nullable(),
})
export default CashClosing

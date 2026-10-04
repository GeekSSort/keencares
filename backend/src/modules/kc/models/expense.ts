import { model } from "@medusajs/framework/utils"

// What the shop spends on running the business (rent, salaries, ads...), entered in Admin > Expenses.
// The dashboard takes these off gross profit to show net profit.
const Expense = model.define("kc_expense", {
  id: model.id({ prefix: "exp" }).primaryKey(),
  // the day the money was spent, as a Dhaka calendar day "YYYY-MM-DD" (a day, not a moment, so no time zone to get wrong)
  spent_on: model.text().index(),
  // one of EXPENSE_CATEGORIES in api/admin/kc/expenses/validators.ts
  category: model.text(),
  // whole taka
  amount: model.number(),
  note: model.text().nullable(),
  created_by: model.text().nullable(),
})
export default Expense

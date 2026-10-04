import { model } from "@medusajs/framework/utils"

// The shop's history: every correction, deletion and change of price, stock or settings, with who did it.
// Rows are only ever added; nothing here is edited or deleted from the admin.
const Activity = model.define("kc_activity", {
  id: model.id({ prefix: "act" }).primaryKey(),
  // who did it: the login's e-mail (kept as text so the line still reads after a user is removed)
  actor: model.text().index(),
  // a short machine name for filtering, e.g. "price.change", "expense.delete"
  kind: model.text().index(),
  // what it was done to, in words: a product's name, "Rent", "Sale KC-237"
  title: model.text(),
  // what changed, in words: "৳195 → ৳210"
  detail: model.text().nullable(),
})
export default Activity

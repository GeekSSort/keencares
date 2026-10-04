import { model } from "@medusajs/framework/utils"

// Stock bought from a supplier, entered in Admin > Purchases. Saving one adds the quantities to the shelf count
// and updates each product's cost price. What is still owed to the supplier is total - paid.
const Purchase = model.define("kc_purchase", {
  id: model.id({ prefix: "pur" }).primaryKey(),
  // the supplier's name as typed; purchases group by it (there is no separate supplier table)
  supplier: model.text().index(),
  // Dhaka calendar day "YYYY-MM-DD"
  bought_on: model.text().index(),
  // the supplier's own invoice / memo number, if any
  invoice_no: model.text().nullable(),
  // [{ variant_id, title, quantity, cost, expiry? }] - cost is per unit, in taka; an expiry ("YYYY-MM") makes the line a batch
  items: model.json(),
  total: model.number(),
  paid: model.number().default(0),
  // the tax (VAT / GST) on the supplier's invoice, already inside `total`; it comes off the tax the shop owes
  tax: model.float().default(0),
  note: model.text().nullable(),
  created_by: model.text().nullable(),
})
export default Purchase

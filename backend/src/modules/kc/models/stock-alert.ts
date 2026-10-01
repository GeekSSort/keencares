import { model } from "@medusajs/framework/utils"

const StockAlert = model.define("kc_stock_alert", {
  id: model.id({ prefix: "sal" }).primaryKey(),
  product_id: model.text().index(),
  variant_id: model.text().nullable(),
  phone: model.text(),
  notified_at: model.dateTime().nullable(),
})
export default StockAlert

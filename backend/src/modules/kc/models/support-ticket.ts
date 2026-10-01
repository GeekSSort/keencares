import { model } from "@medusajs/framework/utils"

// Complaints / questions. The Digital Commerce Guidelines require a reply within 72 hours.
const SupportTicket = model.define("kc_support_ticket", {
  id: model.id({ prefix: "tkt" }).primaryKey(),
  number: model.text().unique(),
  name: model.text(),
  phone: model.text(),
  email: model.text().nullable(),
  order_number: model.text().nullable(),
  topic: model.enum(["order", "delivery", "product", "refund", "other"]).default("other"),
  message: model.text(),
  status: model.enum(["open", "resolved"]).default("open"),
  due_at: model.dateTime(),
  resolved_at: model.dateTime().nullable(),
  staff_note: model.text().nullable(),
})
export default SupportTicket

import { model } from "@medusajs/framework/utils"

// Every time the shop got in touch with a customer about a product running out (Admin > Reminders), and the
// notes staff keep on a customer. Rows are only ever added: it is the record of what was said and when.
const Contact = model.define("kc_contact", {
  id: model.id({ prefix: "ct" }).primaryKey(),
  // the customer: 01XXXXXXXXX
  phone: model.text().index(),
  // what the reminder was about (the product, and the order it was last bought in); null for a note
  product_id: model.text().nullable(),
  order_id: model.text().nullable(),
  // one of CONTACT_HOW in lib/refills.ts: sms | whatsapp | call | note | stop | resume | followup
  how: model.text(),
  note: model.text().nullable(),
  // only for how = followup: the Dhaka day to call back, YYYY-MM-DD; none = the follow-up was cleared
  due_on: model.text().nullable(),
  // the login's e-mail, or "auto" for the daily job
  actor: model.text(),
})
export default Contact

import { model } from "@medusajs/framework/utils"

// Someone who typed a valid mobile number on an ad page's order form. One row per page and number. It becomes "ordered" when that number
// orders from the page (subscriber ad-page-order.ts); one still "open" after a few minutes is listed in Admin > Ad pages > Didn't finish.
const AdLead = model.define("kc_ad_lead", {
  id: model.id({ prefix: "adld" }).primaryKey(),
  ad_page_id: model.text(),
  phone: model.text(),
  name: model.text().nullable(),
  district: model.text().nullable(),
  address: model.text().nullable(),
  // how many pieces they had chosen
  qty: model.number().default(1),
  // open | ordered | called | dropped
  status: model.text().default("open"),
  order_id: model.text().nullable(),
  note: model.text().nullable(),
}).indexes([{ on: ["ad_page_id", "phone"] }, { on: ["status"] }])
export default AdLead

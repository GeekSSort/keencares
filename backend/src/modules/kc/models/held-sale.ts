import { model } from "@medusajs/framework/utils"

// A till sale put aside while the customer fetches something ("Hold this sale"). Kept on the server so any till
// computer can take it back and a cleared browser loses nothing. `data` is what the till needs to rebuild the
// sale: { lines, phone, discount, promo }. Nothing is sold or taken off the shelf until it is paid.
const HeldSale = model.define("kc_held_sale", {
  id: model.id({ prefix: "hs" }).primaryKey(),
  data: model.json(),
  created_by: model.text().nullable(),
})
export default HeldSale

import { model } from "@medusajs/framework/utils"

// Marketing popups managed in Admin > Popups
const Popup = model.define("kc_popup", {
  id: model.id({ prefix: "pop" }).primaryKey(),
  name: model.text(),
  active: model.boolean().default(false),
  // when: after a delay on page load, when the mouse leaves the window, or on the order-confirmed page
  trigger: model.enum(["delay", "exit_intent", "after_order"]).default("delay"),
  delay_seconds: model.number().default(6),
  // which pages: all, home, product, category, blog (ignored for after_order)
  pages: model.json().nullable(),
  // show again after N days once closed (0 = every visit)
  frequency_days: model.number().default(7),
  headline: model.text(),
  body: model.text().nullable(),
  image: model.text().nullable(),
  // discount code created in Admin > Promotions
  code: model.text().nullable(),
  cta_label: model.text().nullable(),
  cta_url: model.text().nullable(),
  // colour block from the brand palette
  theme: model.enum(["green", "lime", "rose", "sky", "sun", "cobalt", "ink", "white"]).default("green"),
  // design options: { picture: top | side, align: left | center, button: filled | outline }
  style: model.json().nullable(),
  starts_at: model.dateTime().nullable(),
  ends_at: model.dateTime().nullable(),
})
export default Popup

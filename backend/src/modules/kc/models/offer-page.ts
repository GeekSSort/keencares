import { model } from "@medusajs/framework/utils"

// An offer page made in Admin > Offer pages: a page of chosen products at /offers/<handle>, with an optional top picture and a word in the
// shop menu. Live when it is switched on and now is inside its dates (lib/offers.ts); an ended one shows "this offer has ended".
const OfferPage = model.define("kc_offer_page", {
  id: model.id({ prefix: "offr" }).primaryKey(),
  // the page's title, and the word in the menu
  title: model.text(),
  // the end of the page's address (/offers/eid-sale); made from the title, kept when the title changes so links hold
  handle: model.text().unique(),
  // one or two sentences under the title; optional
  intro: model.text().nullable(),
  // the wide picture at the top (about 1600 x 500); without one the page draws a coloured band
  image: model.text().nullable(),
  // the products, in the order they were chosen
  product_ids: model.json().nullable(), // string[] of product ids
  // a whole category's products as well (its subcategories included); optional
  category_id: model.text().nullable(),
  // show the title as a word in the shop menu while the page is live
  in_menu: model.boolean().default(true),
  active: model.boolean().default(true),
  starts_at: model.dateTime().nullable(),
  ends_at: model.dateTime().nullable(),
})
export default OfferPage

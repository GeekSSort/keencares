import { model } from "@medusajs/framework/utils"

// An ad page made in Admin > Ad pages: one product on a page of its own at /lp/<handle>, for Facebook and other ads. No shop menu,
// no bag: the order form is on the page and places a cash-on-delivery order in one press (lib/ad-pages.ts).
const AdPage = model.define("kc_ad_page", {
  id: model.id({ prefix: "adpg" }).primaryKey(),
  // the big headline, written to match the ad; also the page's name in the admin
  title: model.text(),
  // the end of the page's address (/lp/eid-honey); made from the title, kept when the title changes so ad links hold
  handle: model.text().unique(),
  // one line under the headline; optional
  subline: model.text().nullable(),
  // the product it sells, and which of its variants (the first one when empty)
  product_id: model.text(),
  variant_id: model.text().nullable(),
  // a picture at the top instead of the product's own photos; optional
  image: model.text().nullable(),
  // a YouTube or Facebook video link; optional
  video_url: model.text().nullable(),
  // the short benefit points (string[]); empty = the product's own "Why people buy it"
  points: model.json().nullable(),
  // the packs the shopper chooses from ({ qty, price, label }[]); price is the whole pack in taka, null = the normal price
  packs: model.json().nullable(),
  // more pictures, shown big one under another ({ src, w, h }[], up to 12): designed posters, the product in use, the pack
  gallery: model.json().nullable(),
  // blocks of information ({ title, text, image: { src, w, h } | null }[], up to 8): the problem, how it works, why this one
  blocks: model.json().nullable(),
  // what real customers said ({ image: { src, w, h } | null, name, place, text }[], up to 20): a screenshot of their message, or their words
  testimonials: model.json().nullable(),
  // which of the product's own parts show (string[]: "how_to_use", "ingredients", "reviews", "faq")
  sections: model.json().nullable(),
  // the page's language: "bn" or "en"
  lang: model.text().default("bn"),
  active: model.boolean().default(true),
  // how many times the page was opened (counted by the page itself)
  visits: model.number().default(0),
})
export default AdPage

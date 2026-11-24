import { model } from "@medusajs/framework/utils"

// Promotional banners managed in Admin > Banners. A banner is live when it is active and now is inside its dates.
const Banner = model.define("kc_banner", {
  id: model.id({ prefix: "ban" }).primaryKey(),
  // admin label, also read out as the image's alt text
  title: model.text(),
  // the picture: wide (1600x400) for the hero and the between-section slots, square (800x800) for deals and offers, and so on per placement; empty for a menu pill. Shown whole at its own ratio; phones use image_mobile when set
  image: model.text(),
  image_mobile: model.text().nullable(),
  // where a tap goes: "/categories/beauty", "/products/handle" or a full https:// address; empty = not clickable
  link: model.text().nullable(),
  // where it shows: a home page section it follows (never above the hero) or a layout (strip, deals, brands, offers, concerns, app, pill); listed in api/admin/kc/banners/validators.ts
  placement: model.text().default("after_hero"),
  active: model.boolean().default(true),
  starts_at: model.dateTime().nullable(),
  ends_at: model.dateTime().nullable(),
  // the label on a big-slider slide's button (placement "slide"); empty = the shop's own "Shop now". Other placements ignore it
  button_label: model.text().nullable(),
  // lower shows first
  rank: model.number().default(0),
})
export default Banner

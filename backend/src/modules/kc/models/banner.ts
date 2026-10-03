import { model } from "@medusajs/framework/utils"

// Promotional banners managed in Admin > Banners. A banner is live when it is active and now is inside its dates.
const Banner = model.define("kc_banner", {
  id: model.id({ prefix: "ban" }).primaryKey(),
  // admin label, also read out as the image's alt text
  title: model.text(),
  // wide image (1600x400 suggested; shown whole at its own ratio); phones use image_mobile when set, else the same image smaller
  image: model.text(),
  image_mobile: model.text().nullable(),
  // where a tap goes: "/categories/beauty", "/products/handle" or a full https:// address; empty = not clickable
  link: model.text().nullable(),
  // which home page section the banner follows (never above the hero); the slots are listed in api/admin/kc/banners/validators.ts
  placement: model.text().default("after_hero"),
  active: model.boolean().default(true),
  starts_at: model.dateTime().nullable(),
  ends_at: model.dateTime().nullable(),
  // lower shows first
  rank: model.number().default(0),
})
export default Banner

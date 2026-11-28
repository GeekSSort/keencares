/**
 * Business details shown across the shop (footer, contact page, policies).
 * Edit here — or override per environment with NEXT_PUBLIC_* variables.
 */
// Literal process.env.NEXT_PUBLIC_* references so Next can inline them in client bundles too.
const or = (v: string | undefined, d = "") => v || d

import type { DeliveryRules } from "./util/delivery"
import type { ShopInfo } from "./util/shop-details"

export const SITE = {
  name: "KeenCares",
  tagline: "সুস্থতার সঙ্গী",
  hours: or(process.env.NEXT_PUBLIC_STORE_HOURS, "9 AM – 9 PM, every day"),
  // the same hours as the text above, in the form search engines read (24 h, every day)
  openingHours: { opens: "09:00", closes: "21:00" },
  hoursBn: or(process.env.NEXT_PUBLIC_STORE_HOURS_BN, "সকাল 9টা – রাত 9টা, প্রতিদিন"),
  phone: or(process.env.NEXT_PUBLIC_STORE_PHONE, "+8801621020044"),
  phoneDisplay: or(process.env.NEXT_PUBLIC_STORE_PHONE_DISPLAY, "+88 016210-20044"),
  altPhone: or(process.env.NEXT_PUBLIC_STORE_ALT_PHONE, "+8801886298005"),
  altPhoneDisplay: or(process.env.NEXT_PUBLIC_STORE_ALT_PHONE_DISPLAY, "+88 018862-98005"),
  email: or(process.env.NEXT_PUBLIC_STORE_EMAIL, "contact@keencares.com"),
  address: or(process.env.NEXT_PUBLIC_STORE_ADDRESS, "Azimpur Adhunik Nagar Market, Shop No-4, 1st Floor, Dhaka-1212"),
  // where staff sign in to the admin; the shop shows "Staff login" to it only inside the phone app
  adminUrl: or(process.env.NEXT_PUBLIC_ADMIN_URL, "https://api.keencares.com/app"),
  mapUrl: or(process.env.NEXT_PUBLIC_STORE_MAP_URL, "https://www.google.com/maps/search/?api=1&query=Azimpur+Adhunik+Nagar+Market+Dhaka"
  ),
  whatsapp: or(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER),
  facebook: or(process.env.NEXT_PUBLIC_FACEBOOK_URL, "https://www.facebook.com/keencares"),
  instagram: or(process.env.NEXT_PUBLIC_INSTAGRAM_URL, "https://www.instagram.com/keencares/"),
  // Licences (shown in the footer when filled in)
  tradeLicense: or(process.env.NEXT_PUBLIC_TRADE_LICENSE),
  bin: or(process.env.NEXT_PUBLIC_BIN),
  dbid: or(process.env.NEXT_PUBLIC_DBID),
  // Delivery days used by the product page, checkout and the delivery policy (the charges are `getDeliveryRules()`)
  delivery: {
    insideDays: [1, 2] as [number, number],
    outsideDays: [5, 7] as [number, number], // from the current published policy — adjust if couriers are faster
  },
  returns: { requestDays: 5, returnDays: 7, damagedHours: 48, refundBusinessDays: 10, cancelHours: 24 },
}

/**
 * Only for when the shop cannot be reached. **Never print these in a page:** the owner changes the charges in the admin, so read them with
 * `getDeliveryRules()` (lib/data/kc.ts).
 */
export const DELIVERY_BASE: DeliveryRules = {
  insideFee: Number(or(process.env.NEXT_PUBLIC_INSIDE_DHAKA_FEE, "70")),
  outsideFee: Number(or(process.env.NEXT_PUBLIC_OUTSIDE_DHAKA_FEE, "130")),
  freeOver: Number(or(process.env.NEXT_PUBLIC_FREE_DELIVERY_OVER, "0")),
}

export const daysLabel = ([a, b]: [number, number], lang: "en" | "bn" = "en") =>
  lang === "bn" ? `${a === b ? a : `${a}-${b}`} দিন` : a === b ? `${a} day${a === 1 ? "" : "s"}` : `${a}-${b} days`
/** the whole return rule in one phrase, so the buy box, FAQs and structured data cannot drift apart */
export const returnsShort = (lang: "en" | "bn" = "en") =>
  lang === "bn"
    ? `ডেলিভারির ${SITE.returns.requestDays} দিনের মধ্যে জানান, ${SITE.returns.returnDays} দিনের মধ্যে ফেরত পাঠান`
    : `tell us within ${SITE.returns.requestDays} days of delivery, send it back within ${SITE.returns.returnDays}`
/** opening hours in the shopper's language */
export const hoursLabel = (lang: "en" | "bn" = "en") => (lang === "bn" ? SITE.hoursBn : SITE.hours)
/** the bare range ("1-2"), for text that brings its own unit, e.g. Bangla */
export const daysRange = ([a, b]: [number, number]) => (a === b ? `${a}` : `${a}-${b}`)

/** What the shop shows until the owner types something else in the admin (Shop settings; see `getShopDetails()`). */
export const SHOP_BASE: ShopInfo = {
  phone: SITE.phone, phoneDisplay: SITE.phoneDisplay, ownPhone: false, altPhone: SITE.altPhone, altPhoneDisplay: SITE.altPhoneDisplay,
  whatsapp: SITE.whatsapp, email: SITE.email, hours: SITE.hours, hoursBn: SITE.hoursBn, ownHours: false,
  address: SITE.address, area: "Azimpur, Dhaka", areaBn: "আজিমপুর, ঢাকা", mapUrl: SITE.mapUrl, facebook: SITE.facebook, instagram: SITE.instagram, youtube: "", tiktok: "",
  tagline: "Right product, right care", taglineBn: "সঠিক পণ্য, সঠিক যত্ন",
  about: "Original supplements, health care, beauty and baby care - imported, checked and delivered across Bangladesh with cash on delivery.",
  aboutBn: "অরিজিনাল সাপ্লিমেন্ট, হেলথকেয়ার, বিউটি ও বেবি কেয়ার পণ্য - ইমপোর্ট করা, যাচাই করা, সারা দেশে ক্যাশ অন ডেলিভারিতে।",
}

// The shop's contact details and footer words: what the owner typed in the admin (Shop settings) laid over
// what the storefront already has. An empty box always means "keep what is there". Pure; checked by shop-details.check.mts.

export type ShopInfo = {
  phone: string; phoneDisplay: string; ownPhone: boolean; altPhone: string; altPhoneDisplay: string; whatsapp: string; email: string
  hours: string; hoursBn: string; ownHours: boolean
  address: string; area: string; areaBn: string; mapUrl: string; facebook: string; instagram: string
  youtube: string; tiktok: string // "" = no button
  tagline: string; taglineBn: string; about: string; aboutBn: string
}
export type SavedShopDetails = Partial<Record<
  "phone" | "alt_phone" | "whatsapp" | "email" | "hours_en" | "hours_bn" | "address" | "area_en" | "area_bn" | "map_url"
  | "facebook" | "instagram" | "youtube" | "tiktok" | "tagline_en" | "tagline_bn" | "about_en" | "about_bn", string>>

/** A number as typed ("+88 016210-20044", "01886298005") as a `tel:` address: no spaces or dashes, with the country code. */
export const telOf = (typed: string): string => {
  const s = typed.replace(/[^\d+]/g, "")
  return /^01/.test(s) ? `+88${s}` : /^880/.test(s) ? `+${s}` : s
}
/** The same number as wa.me wants it: digits only, with the country code. */
export const waOf = (typed: string): string => telOf(typed).replace(/\D/g, "")

export function mergeShopDetails(saved: SavedShopDetails | null | undefined, base: ShopInfo): ShopInfo {
  const s = (k: keyof SavedShopDetails) => (saved?.[k] ?? "").trim()
  // a Bangla box left empty shows the English the owner typed, not the old Bangla, which would say something else
  const pair = (en: string, bn: string, baseEn: string, baseBn: string) => [en || baseEn, bn || en || baseBn] as const
  const [hours, hoursBn] = pair(s("hours_en"), s("hours_bn"), base.hours, base.hoursBn)
  const [area, areaBn] = pair(s("area_en"), s("area_bn"), base.area, base.areaBn)
  const [tagline, taglineBn] = pair(s("tagline_en"), s("tagline_bn"), base.tagline, base.taglineBn)
  const [about, aboutBn] = pair(s("about_en"), s("about_bn"), base.about, base.aboutBn)
  return {
    phone: s("phone") ? telOf(s("phone")) : base.phone,
    phoneDisplay: s("phone") || base.phoneDisplay,
    ownPhone: !!s("phone"),
    altPhone: s("alt_phone") ? telOf(s("alt_phone")) : base.altPhone,
    altPhoneDisplay: s("alt_phone") || base.altPhoneDisplay,
    whatsapp: s("whatsapp") ? waOf(s("whatsapp")) : base.whatsapp,
    email: s("email") || base.email,
    hours, hoursBn, ownHours: !!(s("hours_en") || s("hours_bn")),
    address: s("address") || base.address,
    area, areaBn,
    mapUrl: s("map_url") || base.mapUrl,
    facebook: s("facebook") || base.facebook,
    instagram: s("instagram") || base.instagram,
    youtube: s("youtube") || base.youtube,
    tiktok: s("tiktok") || base.tiktok,
    tagline, taglineBn, about, aboutBn,
  }
}

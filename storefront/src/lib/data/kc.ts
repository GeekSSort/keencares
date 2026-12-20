"use server"

import { getT } from "@lib/i18n/server"
import { friendlyError } from "@lib/util/friendly-error"
import type { Pair } from "@lib/util/page-text"
import { sdk } from "@lib/config"
import type { TrackConfig } from "@lib/tracking/track"
import { DELIVERY_BASE, SHOP_BASE } from "@lib/site"
import { mergeDelivery, type DeliveryRules, type SavedDelivery } from "@lib/util/delivery"
import { mergeShopDetails, type SavedShopDetails, type ShopInfo } from "@lib/util/shop-details"

export type ConfirmView = {
  id: string
  display_id: number
  status: string
  confirmation: "pending" | "confirmed" | "cancelled"
  total: number
  currency_code: string
  name?: string
  address?: string
  items: { title: string; quantity: number; thumbnail?: string }[]
  shipped: boolean
}

export async function getConfirmation(id: string, t: string) {
  return sdk.client
    .fetch<{ order: ConfirmView }>(`/store/order-confirmations/${id}`, { query: { t }, cache: "no-store" })
    .then((r) => r.order)
    .catch(() => null)
}

export async function answerConfirmation(id: string, t: string, decision: "confirm" | "cancel") {
  try {
    const r = await sdk.client.fetch<{ order: ConfirmView }>(`/store/order-confirmations/${id}`, {
      method: "POST",
      body: { t, decision },
    })
    return { order: r.order, error: null as string | null }
  } catch (e: any) {
    const tr = await getT()
    return { order: null, error: tr(e?.message || "Something went wrong", "কাজটি করা যায়নি। আমাদের ফোন করুন।") }
  }
}

export type TrackView = {
  display_id: number
  name?: string
  city?: string
  total: number
  currency_code: string
  cancelled: boolean
  steps: { key: string; label: string; at: string | null; done: boolean }[]
  courier: { name: string; tracking_code: string; tracking_url?: string; status: string } | null
  items: { title: string; quantity: number; thumbnail?: string }[]
}

export async function trackOrder(phone: string, order: string) {
  try {
    const r = await sdk.client.fetch<{ order: TrackView }>("/store/kc/track", { method: "POST", body: { phone, order } })
    return { order: r.order, error: null as string | null }
  } catch (e: any) {
    // the API answers in English: say the two usual ones in Bangla
    const tr = await getT()
    const msg = String(e?.message || "No order found")
    return { order: null, error: tr(msg, /no order/i.test(msg) ? "এই মোবাইল নম্বর ও অর্ডার নম্বরে কোনো অর্ডার পাওয়া যায়নি" : /enter your/i.test(msg) ? "মোবাইল নম্বর ও অর্ডার নম্বর লিখুন" : msg) }
  }
}

export type ContactInput = {
  name: string
  phone: string
  email?: string
  order_number?: string
  topic: "order" | "delivery" | "product" | "refund" | "other"
  message: string
  website?: string
}

/** Contact form → support ticket (SMS receipt with the ticket number). */
export async function sendContactMessage(input: ContactInput) {
  try {
    const r = await sdk.client.fetch<{ number: string; reply_hours: number }>(`/store/support-tickets`, {
      method: "POST",
      body: input,
    })
    return { ticket: r, error: null as string | null }
  } catch (e: any) {
    const tr = await getT()
    const msg = String(e?.message || "")
    return {
      ticket: null,
      error: /too many/i.test(msg) ? tr("You've sent a few messages already. Please call us instead.", "আপনি কয়েকটি মেসেজ পাঠিয়ে ফেলেছেন। দয়া করে আমাদের ফোন করুন।") : friendlyError(msg, tr("Couldn't send. Please call us.", "পাঠানো যায়নি। দয়া করে আমাদের ফোন করুন।"), tr),
    }
  }
}

export type HomeProduct = { id: string; title: string; handle: string; thumbnail: string | null }
export type HomeReview = { id: string; name: string; rating: number; title: string | null; body: string; images: string[]; verified: boolean; created_at: string; product: HomeProduct }
export type HomeVideo = { product: HomeProduct; video: { url: string; title?: string } }

/** Newest good reviews and product videos for the home page carousels (cached for five minutes). */
export async function getHomeHighlights() {
  return sdk.client
    .fetch<{ reviews: HomeReview[]; videos: HomeVideo[] }>("/store/home-highlights", { next: { revalidate: 300, tags: ["home-highlights"] }, cache: "force-cache" })
    .catch(() => ({ reviews: [] as HomeReview[], videos: [] as HomeVideo[] }))
}

/**
 * Product ids by pieces sold in the last `days` days, best first (cached five minutes), from the whole shop or from the given categories.
 * Empty when nothing has sold or the shop cannot be reached.
 */
export async function getPopularIds(days: number, limit = 24, categoryIds: string[] = []) {
  const query = { days, limit, ...(categoryIds.length ? { category: categoryIds.join(",") } : {}) }
  return sdk.client
    .fetch<{ product_ids: string[] }>("/store/kc/popular", { query, next: { revalidate: 300, tags: ["popular"] }, cache: "force-cache" })
    .then((r) => r.product_ids)
    .catch(() => [] as string[])
}

/**
 * The error screen tells the shop that a page broke, and the owner hears about it on Telegram (the backend de-duplicates and caps it).
 * Only the page's address (no query string), a short message and Next's error digest are sent, nothing about the visitor. Never throws.
 */
export async function reportClientError(input: { path: string; message?: string; digest?: string }): Promise<void> {
  try {
    await sdk.client.fetch("/store/kc/client-error", {
      method: "POST",
      body: { path: input.path.split("?")[0].slice(0, 200), message: input.message?.slice(0, 300), digest: input.digest?.slice(0, 80) },
      signal: AbortSignal.timeout(5000),
    })
  } catch {
    // the shop may be the very thing that is down; there is nothing to do about it here
  }
}

/** The owner's wording for the shared blocks of the product page (admin: Settings > Store > Product page). An empty text means the standard wording built into each block. */
export type ProductPageSettings = {
  strip: { on: boolean; lines: Pair[] }
  compare: { on: boolean; title: Pair; rows: { q: Pair; us: Pair; them: Pair }[] }
  help: { on: boolean; title: Pair; text: Pair }
  packs: { on: boolean; options: number[] }
}
const NONE: Pair = { en: "", bn: "" }
// not exported: a "use server" file may export only async functions
const STANDARD_PRODUCT_PAGE: ProductPageSettings = {
  strip: { on: true, lines: [NONE, NONE, NONE] },
  compare: { on: true, title: NONE, rows: [] },
  help: { on: true, title: NONE, text: NONE },
  packs: { on: true, options: [1, 2, 3] },
}

/** Cached for a minute, so a change in the admin shows within that time; if the shop cannot be reached every block shows its standard wording. */
export async function getProductPage(): Promise<ProductPageSettings> {
  return sdk.client
    .fetch<{ product_page?: ProductPageSettings }>("/store/kc/product-page", { next: { revalidate: 60, tags: ["product-page"] }, cache: "force-cache" })
    .then((r) => r.product_page ?? STANDARD_PRODUCT_PAGE)
    .catch(() => STANDARD_PRODUCT_PAGE)
}

export type DisplaySettings = { discount_pill: boolean; hero_image: string; photo_mark: boolean }

/**
 * What the shop window shows, set in the admin (Settings > Store > Display): the round "% off" sticker over a product's picture (OFF unless
 * the owner turns it on), the small KeenCares logo in a corner of product photos (ON unless the owner turns it off; `PhotoMark`) and the picture
 * of the home banner's first slide ("" = none). If the shop cannot be reached the sticker stays off, the logo on and the picture empty. Cached for a minute, so a change
 * in the admin shows within that time. The prices themselves (the new price and the crossed-out old one) never depend on it.
 */
export async function getDisplay(): Promise<DisplaySettings> {
  return sdk.client
    .fetch<{ display?: { discount_pill?: boolean; hero_image?: string; photo_mark?: boolean } }>("/store/kc/display", { next: { revalidate: 60, tags: ["display"] }, cache: "force-cache" })
    .then((r) => ({
      discount_pill: r.display?.discount_pill === true,
      hero_image: typeof r.display?.hero_image === "string" ? r.display.hero_image : "",
      photo_mark: r.display?.photo_mark !== false,
    }))
    .catch(() => ({ discount_pill: false, hero_image: "", photo_mark: true }))
}

/** The shop's contact details, social links and footer words: what the owner typed (admin: Shop settings), else what is built in. */
export async function getShopDetails(): Promise<ShopInfo> {
  return sdk.client
    .fetch<{ shop_details?: SavedShopDetails }>("/store/kc/shop-details", { next: { revalidate: 60, tags: ["shop-details"] }, cache: "force-cache" })
    .then((r) => mergeShopDetails(r.shop_details, SHOP_BASE))
    .catch(() => SHOP_BASE)
}

/**
 * The delivery charges and the free-delivery amount (whole taka, 0 = none) the checkout applies, set in the admin (Shop settings >
 * Delivery charge). Cached for a minute, so a change shows within that time. If the shop cannot be reached, the amounts built into the page.
 */
export async function getDeliveryRules(): Promise<DeliveryRules> {
  return sdk.client
    .fetch<{ delivery?: SavedDelivery }>("/store/kc/delivery", { next: { revalidate: 60, tags: ["delivery"] }, cache: "force-cache" })
    .then((r) => mergeDelivery(r.delivery, DELIVERY_BASE))
    .catch(() => DELIVERY_BASE)
}

export async function getFreeDeliveryOver(): Promise<number> {
  return (await getDeliveryRules()).freeOver
}

export type PromoBanner = { id: string; title: string; image: string; image_mobile: string | null; link: string | null; placement: string; /** the words on a big-slider slide's button (placement "slide") */ button_label?: string | null } // placement: a home page slot such as "after_hero" (see the admin Banners page for the list)

/** Banners that are live right now. Cached for a minute, so a scheduled banner appears or comes down within that time. */
export async function getBanners() {
  return sdk.client
    .fetch<{ banners: PromoBanner[] }>("/store/banners", { next: { revalidate: 60, tags: ["banners"] }, cache: "force-cache" })
    .then((r) => r.banners)
    .catch(() => [] as PromoBanner[])
}

export type PromoPopupData = {
  id: string; trigger: "delay" | "exit_intent" | "after_order"; delay_seconds: number; pages: string[]; frequency_days: number
  headline: string; body: string | null; image: string | null; code: string | null; cta_label: string | null; cta_url: string | null
  theme: "green" | "lime" | "ink" | "white"
  style: { picture: "top" | "side"; align: "left" | "center"; button: "filled" | "outline" }
}

/** Popups that are live right now (cached for a minute). The PromoPopup component decides which one to show and when. */
export async function getPopups() {
  return sdk.client
    .fetch<{ popups: PromoPopupData[] }>("/store/popups", { next: { revalidate: 60, tags: ["popups"] }, cache: "force-cache" })
    .then((r) => r.popups)
    .catch(() => [] as PromoPopupData[])
}

/** An offer page (admin Offer pages). `state` is live, scheduled, ended or off; only a live page carries its products. */
export type OfferPage = {
  title: string; handle: string; state: "live" | "scheduled" | "ended" | "off"
  intro?: string | null; image?: string | null; product_ids?: string[]; category_id?: string | null; in_menu?: boolean; ends_at?: string | null
}

/** The offer pages that are live now (for the menu words). Cached a minute, like banners; an empty list when the shop cannot be reached. */
export async function getOffers() {
  return sdk.client
    .fetch<{ offers: { title: string; handle: string; in_menu: boolean }[] }>("/store/kc/offers", { next: { revalidate: 60, tags: ["offers"] }, cache: "force-cache" })
    .then((r) => r.offers)
    .catch(() => [] as { title: string; handle: string; in_menu: boolean }[])
}

/** One offer page by its address, or null when no page has it. A failure other than "not found" throws (an error page, never cached). */
export async function getOffer(handle: string): Promise<OfferPage | null> {
  try {
    const r = await sdk.client.fetch<{ offer: OfferPage }>(`/store/kc/offers/${encodeURIComponent(handle)}`, { next: { revalidate: 60, tags: ["offers"] }, cache: "force-cache" })
    return r.offer
  } catch (e: any) {
    if (e?.status === 404 || /not found|No offer page/i.test(String(e?.message))) return null
    throw e
  }
}

/**
 * The ad and analytics tags the owner switched on (admin: Shop settings > Ads and analytics tags): ids only, the secret keys stay on
 * the server. Cached a minute. If the shop cannot be reached, the build-time ids (NEXT_PUBLIC_GA_ID / NEXT_PUBLIC_META_PIXEL_ID), if any.
 */
export async function getTracking(): Promise<TrackConfig> {
  const fallback: TrackConfig = { ga4: process.env.NEXT_PUBLIC_GA_ID || undefined, pixel: process.env.NEXT_PUBLIC_META_PIXEL_ID || undefined }
  return sdk.client
    .fetch<{ tracking?: TrackConfig }>("/store/kc/tracking", { next: { revalidate: 60, tags: ["tracking"] }, cache: "force-cache" })
    .then((r) => ({ ...fallback, ...Object.fromEntries(Object.entries(r.tracking || {}).filter(([, v]) => v !== "" && v != null)) }) as TrackConfig)
    .catch(() => fallback)
}

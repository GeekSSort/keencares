// Thin client for the Medusa store API (the same one the website uses).
import AsyncStorage from '@react-native-async-storage/async-storage'
import { Image } from 'expo-image'
const BASE = (process.env.EXPO_PUBLIC_MEDUSA_URL || 'http://localhost:9000').replace(/\/$/, '')
const KEY = process.env.EXPO_PUBLIC_MEDUSA_KEY || ''

let token: string | null = null
export const setToken = (t: string | null) => { token = t }
/**
 * A sign-in lasts a day on the server (Medusa's `jwtExpiresIn`); the phone keeps it longer. When a call made with it is
 * refused as unauthorised, the app signs itself out (`ShopProvider` listens) instead of staying "signed in" while its orders,
 * shelf and saved address quietly stop loading.
 */
let onExpired: (() => void) | null = null
export const whenSignInExpires = (fn: (() => void) | null) => { onExpired = fn }

/** A call the shop answered with an error; `status` says which, and is missing when there was no answer at all. */
export class ShopError extends Error { constructor(message: string, readonly status?: number) { super(message) } }

export async function api<T = any>(path: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}): Promise<T> {
  let res: Response
  try {
    res = await fetch(BASE + path, {
      method: init.method || (init.body ? 'POST' : 'GET'),
      headers: {
        'content-type': 'application/json',
        'x-publishable-api-key': KEY,
        ...init.headers,
        ...(token ? { authorization: `Bearer ${token}` } : {}),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
    })
  } catch {
    throw new ShopError('No connection. Check your internet and try again.')
  }
  const json = await res.json().catch(() => ({}))
  // only a refused sign-in that this call actually sent counts (a wrong password on the sign-in form is a 401 too, sent without one)
  if (res.status === 401 && token && !init.headers?.authorization) { onExpired?.(); throw new Error('Your sign-in has ended. Please sign in again.') }
  // 502 to 504: the server is restarting or has more to do than it can (its answer is then a web page, not a message)
  if (res.status >= 502 && res.status <= 504) throw new ShopError('The shop is busy right now. Please try again in a minute.', res.status)
  if (!res.ok) throw new ShopError(json.message || `Something went wrong (${res.status})`, res.status)
  return json as T
}

/** Retain guest ownership proof after the completed bag is cleared. */
export const rememberOrder = (orderId: string, cartId: string) => AsyncStorage.setItem(`kc_order_cart_${orderId}`, cartId)
export async function retrieveOrder(orderId: string) {
  const cartId = await AsyncStorage.getItem(`kc_order_cart_${orderId}`)
  return api<{ order: any }>(`/store/orders/${encodeURIComponent(orderId)}`, {
    headers: cartId ? { 'x-kc-order-cart': cartId } : undefined,
  }).then((r) => r.order)
}

/** Uploaded pictures are stored with the backend's own address; on a phone "localhost" is the phone, so point them at BASE. */
export const media = (url?: string | null) => (url ? url.replace(/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?/, BASE) : null)

/**
 * A product or poster picture at about the size it is drawn, through the website's image optimizer (a 500 KB original
 * becomes a ~20 KB WebP). Only when EXPO_PUBLIC_IMAGE_OPT_URL is set; local addresses and an unset variable leave the
 * picture as it is, so development and older builds keep working.
 */
const OPT = (process.env.EXPO_PUBLIC_IMAGE_OPT_URL || '').replace(/\/$/, '')
// the widths the website's optimizer accepts: `images.deviceSizes` and `images.imageSizes` in storefront/next.config.js (any other width is a 400)
const SIZES = [64, 128, 256, 384, 640, 828, 1080, 1920]
export const thumb = (url: string | null | undefined, width: number) => {
  if (!url || !OPT || !/^https?:\/\//.test(url) || /^https?:\/\/(localhost|127\.0\.0\.1)/.test(url)) return url ?? null
  const w = SIZES.find((x) => x >= width) ?? SIZES[SIZES.length - 1]
  return `${OPT}/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=75`
}
/** Warm the picture cache for pictures that are about to scroll into view. Never throws. */
export const prefetch = (urls: (string | null | undefined)[]) => { const list = urls.filter((u): u is string => !!u); if (list.length) Image.prefetch(list, 'disk').catch(() => {}) }

/** What a bag comes to when free delivery is worked out: after promo codes, the website's rule (`deliveryIsFree`, storefront/src/lib/util/delivery.ts). */
export const freeDeliveryBase = (cart: any) => (cart?.item_total != null && Number.isFinite(Number(cart.item_total)) ? Number(cart.item_total) : shelfSubtotal(cart))

/** The website's address: where a link that has no screen in the app opens. */
export const SITE = (process.env.EXPO_PUBLIC_SITE_URL || 'https://keencares.com').replace(/\/$/, '')

export type Banner = { id: string; title: string; image: string; image_mobile: string | null; link: string | null; placement?: string }
export type Region = { id: string; currency_code: string }
/** `children`: the ids of its subcategories, whose products its shelf shows too (as on the website). Older servers send none. */
export type Category = { id: string; name: string; handle: string; description: string | null; image: string | null; children?: string[] }
/** `display.discount_pill`: the owner's Shop settings switch for the round "% off" sticker on product pictures (off unless switched on). */
export type Home = { banners: Banner[]; categories: Category[]; winter_tag_id: string | null; region: Region | null; display?: { discount_pill: boolean } }

const fetchRegion = () => api<{ regions: any[] }>('/store/regions').then((r) => (r.regions.find((x) => x.countries?.some((c: any) => c.iso_2 === 'bd')) || r.regions[0]) as Region)

/**
 * Everything the Shop screen needs before its first product, in one request (`/store/kc/app-home`): the live banners,
 * the top categories with a picture, the `winter` tag and the region. A server without that route (404) is asked for the
 * same things one by one, so an older server still works. One shared promise: the first caller starts it, a failure is
 * not kept, so the next caller tries again.
 */
let home: Promise<Home> | null = null
export const getHome = () =>
  (home ??= api<Home>('/store/kc/app-home')
    .catch(() => slowHome())
    .then((h) => { if (h.region) AsyncStorage.setItem('kc-region', JSON.stringify(h.region)).catch(() => {}); return h })
    .catch((e) => { home = null; throw e }))
async function slowHome(): Promise<Home> {
  const region = await fetchRegion()
  const [banners, winter, all, display] = await Promise.all([
    api<{ banners: Banner[] }>('/store/banners').then((r) => r.banners, () => [] as Banner[]),
    api<{ product_tags: { id: string }[] }>('/store/product-tags?value=winter&fields=id').then((r) => r.product_tags?.[0]?.id ?? null, () => null),
    api<{ product_categories: any[] }>('/store/product-categories?limit=100&fields=id,name,handle,description,parent_category_id').then((r) => r.product_categories, () => [] as any[]),
    api<{ display: { discount_pill: boolean } }>('/store/kc/display').then((r) => ({ discount_pill: !!r.display?.discount_pill }), () => ({ discount_pill: false })),
  ])
  const cats = all.filter((c) => !c.parent_category_id)
  const categories = await Promise.all(cats.map(async (c): Promise<Category> => {
    const children = all.filter((x) => x.parent_category_id === c.id).map((x) => x.id as string)
    const image = (await listIn(region.id, { category_id: [c.id, ...children], limit: 1 }, 'id,thumbnail').catch(() => null))?.products[0]?.thumbnail ?? null
    return { id: c.id, name: c.name, handle: c.handle, description: c.description ?? null, image, children }
  }))
  return { banners, categories, winter_tag_id: winter, region, display }
}

/** Banners that are live now in admin Banners; none is not an error. */
export const listBanners = () => getHome().then((h) => h.banners, () => [] as Banner[])
/** Top-level categories, each with one of its product photos to show (categories have no picture of their own). */
export const listCategories = () => getHome().then((h) => h.categories)
/** A category and its subcategories: what its shelf asks for. */
export const aisleIds = (c?: Category | null) => (c ? [c.id, ...(c.children || [])] : [])
/** Whether the owner switched the "% off" sticker on (Shop settings); off when the shop cannot say. */
export const discountPill = () => getHome().then((h) => !!h.display?.discount_pill, () => false)

/** The web address of the intimate category. */
export const INTIMATE = 'sexual-wellness'
/**
 * The ids of the intimate products (the Sexual Wellness category and its subcategories). They stay out of the mixed lists
 * (All, On sale, Popular now) and show only on their own shelf or when searched for, the website's rule (`isShowable`).
 * One small request, kept for the visit; a failure keeps nothing out rather than hiding the shop.
 */
let intimate: Promise<Set<string>> | null = null
export const intimateIds = () =>
  (intimate ??= getHome()
    .then(async (h) => {
      const ids = aisleIds(h.categories.find((c) => c.handle === INTIMATE))
      if (!ids.length || !h.region) return new Set<string>()
      const r = await listIn(h.region.id, { category_id: ids, limit: 200 }, 'id')
      return new Set(r.products.map((p) => p.id))
    })
    .catch(() => { intimate = null; return new Set<string>() }))

let region: Promise<Region> | null = null
/**
 * The Bangladesh region; prices are calculated for it. It never changes, so the last one is kept on the phone: the first
 * product call does not wait for the network. Without a saved one it waits for the home request, which carries it.
 */
export const getRegion = () =>
  (region ??= (async () => {
    const saved = await AsyncStorage.getItem('kc-region').catch(() => null)
    if (saved) { try { const r = JSON.parse(saved) as Region; getHome().catch(() => {}); return r } catch {} }
    const h = await getHome()
    if (!h.region) throw new Error('No region')
    return h.region
  })().catch((e) => { region = null; throw e }))

export type Variant = {
  id: string; title: string; manage_inventory?: boolean; allow_backorder?: boolean; inventory_quantity?: number
  calculated_price?: { calculated_amount: number; original_amount: number }
}
export type Product = {
  id: string; title: string; handle: string; thumbnail: string | null; description: string | null
  categories?: { id: string; handle: string }[]; collection?: { title: string } | null
  images?: { id: string; url: string }[]; metadata?: Record<string, any> | null; variants?: Variant[]
}
/** Everything a product page and the shelf read. */
export const FIELDS = 'id,title,handle,thumbnail,description,*images,+metadata,*variants.calculated_price,+variants.inventory_quantity'
/** The same with the product's categories (for "More like this") and its brand. */
export const PAGE_FIELDS = `${FIELDS},*categories,*collection`
/** What a grid of products needs: no description, no extra photos, no metadata. A third of the download. */
const LIST = 'id,title,handle,thumbnail,*variants.calculated_price,+variants.inventory_quantity'

/** A list value (`id: [a, b]`) is sent the way Medusa reads lists: `id[]=a&id[]=b`. */
const listIn = (regionId: string, params: Record<string, string | number | string[] | undefined>, fields: string) => {
  const q = Object.entries({ region_id: regionId, fields, limit: 20, ...params })
    .filter(([, v]) => v !== undefined && v !== '')
    .flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => `${k}[]=${encodeURIComponent(x)}`) : [`${k}=${encodeURIComponent(String(v))}`]))
    .join('&')
  return api<{ products: Product[]; count: number }>(`/store/products?${q}`)
}
export async function listProducts(params: Record<string, string | number | string[] | undefined> = {}, fields = LIST) {
  return listIn((await getRegion()).id, params, fields)
}

/** A product as the shop's fast list gives it (`GET /store/fast-products`, backend/src/lib/fast-catalog.ts). */
type Fast = { id: string; title: string; handle: string; thumbnail: string | null; intimate: boolean; restricted: boolean; showable: boolean; variants: { id: string; price: number | null; original_price: number | null; in_stock: boolean }[] }
/** `showable`: a photo, in stock, not prescription-only and not intimate, so it may stand in a mixed row. */
export type CardProduct = Product & { intimate: boolean; showable: boolean }
export const CARDS_MAX = 100
/**
 * Products for cards, newest first, from the fast list: one query on the server and kept there for a minute, where `/store/products` works
 * out every price and count again for each caller. Lists of the whole shop use this, so many phones opening the app do not slow the shop down.
 */
export async function listCards(offset = 0, limit = CARDS_MAX): Promise<{ products: CardProduct[]; count: number; got: number }> {
  const r = await api<{ products: Fast[]; count: number }>(`/store/fast-products?region_id=${(await getRegion()).id}&limit=${limit}&offset=${offset}`)
  const products = r.products.filter((p) => p.variants.some((v) => v.price !== null)).map((p): CardProduct => ({
    id: p.id, title: p.title, handle: p.handle, thumbnail: p.thumbnail, description: null, intimate: p.intimate, showable: p.showable,
    metadata: p.restricted ? { kc_restricted: 'true' } : null,
    variants: p.variants.map((v) => ({ id: v.id, title: '', manage_inventory: !v.in_stock, inventory_quantity: 0, calculated_price: { calculated_amount: v.price ?? 0, original_amount: v.original_price ?? v.price ?? 0 } })),
  }))
  return { products, count: r.count, got: r.products.length }
}

/**
 * What the items in a bag come to at the prices the shopper saw. `item_subtotal` cannot be used for this: when
 * prices include tax it has the tax taken out. Same rule as the website (storefront/src/lib/util/tax.ts).
 */
export const shelfSubtotal = (cart: any) => ((cart?.items || []) as any[]).reduce((s, i) => s + Number(i.unit_price || 0) * Number(i.quantity || 0), 0)
/** The tax on a bag: how much, what the shop calls it, and whether it is already inside the prices. Null when there is none. */
export function taxLine(cart: any) {
  const amount = Number(cart?.tax_total || 0)
  if (!(amount > 0)) return null
  const items = (cart?.items || []) as any[]
  return { amount, name: (items.find((i) => i.tax_lines?.length)?.tax_lines[0].description as string) || 'Tax', included: !!items[0]?.is_tax_inclusive }
}

export const taka = (n?: number | null) => '৳' + Math.round(Number(n) || 0).toLocaleString('en-IN')
/**
 * The price, and the old price to cross out. An old price more than 80% above the price is a typing mistake in the data, not a
 * real discount (the website's `believableWas`, storefront/src/lib/util/old-price.ts): it is left out, so no crossed-out price,
 * no saving and no "On sale" for it.
 */
export const MAX_BELIEVABLE_OFF = 80
export const priceOf = (v?: Variant, /** the old price typed on the product (`kc_mrp`); the product page uses it, as on the website */ mrp = 0) => {
  const now = v?.calculated_price?.calculated_amount ?? 0
  const original = Math.max(v?.calculated_price?.original_amount ?? 0, mrp || 0)
  const believable = original > now && now > 0 && ((original - now) / original) * 100 <= MAX_BELIEVABLE_OFF
  return { now, was: believable ? original : now }
}
export const inStock = (v?: Variant) => !!v && (!v.manage_inventory || !!v.allow_backorder || (v.inventory_quantity ?? 0) > 0)

/** Same rule as the website and the server: any spelling of a Bangladesh mobile number becomes 01XXXXXXXXX, or null. */
export function normalizeBdPhone(input?: string | null): string | null {
  if (!input) return null
  let d = String(input).replace(/[০-৯]/g, (c) => String('০১২৩৪৫৬৭৮৯'.indexOf(c))).replace(/\D/g, '')
  if (d.startsWith('880')) d = d.slice(2)
  else if (d.startsWith('88')) d = d.slice(2)
  if (d.length === 10 && d.startsWith('1')) d = '0' + d
  return /^01[3-9]\d{8}$/.test(d) ? d : null
}

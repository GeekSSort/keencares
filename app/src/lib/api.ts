// Thin client for the Medusa store API (the same one the website uses).
import AsyncStorage from '@react-native-async-storage/async-storage'
const BASE = (process.env.EXPO_PUBLIC_MEDUSA_URL || 'http://localhost:9000').replace(/\/$/, '')
const KEY = process.env.EXPO_PUBLIC_MEDUSA_KEY || ''

let token: string | null = null
export const setToken = (t: string | null) => { token = t }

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
    throw new Error('No connection. Check your internet and try again.')
  }
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.message || `Something went wrong (${res.status})`)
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

export type Banner = { id: string; title: string; image: string; image_mobile: string | null; link: string | null }
/** Banners that are live now in admin Banners; none is not an error. */
export const listBanners = () => api<{ banners: Banner[] }>('/store/banners').then((r) => r.banners, () => [] as Banner[])

export type Region = { id: string; currency_code: string }
let region: Promise<Region> | null = null
/** The Bangladesh region; prices are calculated for it. */
export const getRegion = () =>
  (region ??= api<{ regions: any[] }>('/store/regions')
    .then((r) => r.regions.find((x) => x.countries?.some((c: any) => c.iso_2 === 'bd')) || r.regions[0])
    .catch((e) => { region = null; throw e }))

export type Variant = {
  id: string; title: string; manage_inventory?: boolean; allow_backorder?: boolean; inventory_quantity?: number
  calculated_price?: { calculated_amount: number; original_amount: number }
}
export type Product = {
  id: string; title: string; handle: string; thumbnail: string | null; description: string | null
  images?: { id: string; url: string }[]; metadata?: Record<string, any> | null; variants?: Variant[]
}
const FIELDS = 'id,title,handle,thumbnail,description,*images,+metadata,*variants.calculated_price,+variants.inventory_quantity'

/** A list value (`id: [a, b]`) is sent the way Medusa reads lists: `id[]=a&id[]=b`. */
export async function listProducts(params: Record<string, string | number | string[] | undefined> = {}) {
  const { id } = await getRegion()
  const q = Object.entries({ region_id: id, fields: FIELDS, limit: 20, ...params })
    .filter(([, v]) => v !== undefined && v !== '')
    .flatMap(([k, v]) => (Array.isArray(v) ? v.map((x) => `${k}[]=${encodeURIComponent(x)}`) : [`${k}=${encodeURIComponent(String(v))}`]))
    .join('&')
  return api<{ products: Product[]; count: number }>(`/store/products?${q}`)
}

export type Category = { id: string; name: string; handle: string; description: string | null; image: string | null }
/** Top-level categories, each with one of its product photos to show (categories have no picture of their own). */
export async function listCategories(): Promise<Category[]> {
  const { product_categories } = await api<{ product_categories: any[] }>('/store/product-categories?limit=50&fields=id,name,handle,description,parent_category_id')
  const top = product_categories.filter((c) => !c.parent_category_id)
  return Promise.all(top.map(async (c) => ({ ...c, image: (await listProducts({ category_id: c.id, limit: 1 }).catch(() => null))?.products[0]?.thumbnail ?? null })))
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
export const priceOf = (v?: Variant) => ({
  now: v?.calculated_price?.calculated_amount ?? 0,
  was: v?.calculated_price?.original_amount ?? 0,
})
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

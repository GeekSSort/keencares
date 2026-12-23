/**
 * The shop's tracking plan as code (KeenCares Analytics plan v1.1, sections 7 and 8). Every event the storefront sends is named here
 * with its fields, so the compiler refuses an event that is not in the plan or one missing a field. Names and fields follow GA4's
 * recommended e-commerce events (snake_case); Meta's names are worked out from them in `metaEvent()` below, the one place that knows
 * them, so the browser Pixel and the server's Conversions API copy always agree. Pure: checked by events.check.mts.
 */

export const CURRENCY = "BDT" as const
export const AFFILIATION = "KeenCares Online"

/** One product line, identical on every e-commerce event (plan 7.4). item_id is the VARIANT id: the same id as the catalogue feed and Meta's content_ids. */
export type Item = {
  item_id: string
  item_group_id?: string
  item_name: string
  item_brand?: string
  item_category?: string
  item_category2?: string
  item_variant?: string
  price: number
  discount?: number
  quantity: number
  coupon?: string
  item_list_id?: string
  item_list_name?: string
  index?: number
  affiliation?: string
  in_stock?: boolean
  /** health-condition or intimate product: its name never goes to an ad platform (plan 6.4) */
  sensitive?: boolean
}

export type AddMethod = "pdp" | "list" | "cart_qty" | "cross_sell" | "buy_now" | "bundle" | "ad_page" | "reorder"
export type ShippingTier = "inside_dhaka" | "outside_dhaka" | "free"
export type PaymentType = "cod" | "bkash" | "card"
export type CheckoutType = "cart" | "buy_now" | "ad_page"
export type ContactMethod = "phone" | "whatsapp" | "email" | "messenger"
export type PageType = "home" | "category" | "collection" | "search" | "product" | "cart" | "checkout" | "confirmation" | "account" | "track" | "bundles" | "blog_index" | "blog_post" | "content" | "offer" | "ad_page" | "404"

/** What the shopper typed, in plain text; hashed on the way out (the Pixel hashes it itself, the server with SHA-256). */
export type UserData = { ph?: string; em?: string; fn?: string; ln?: string; ct?: string; st?: string; country?: "bd"; external_id?: string }

type Ecom = { currency: typeof CURRENCY; value: number; items: Item[] }

export type Events = {
  virtual_page_view: { page_type: PageType; language: "en" | "bn"; login_status: "logged_in" | "guest"; page_title: string; page_location: string }
  view_item_list: { ecommerce: { item_list_id: string; item_list_name: string; items: Item[] } }
  select_item: { ecommerce: { item_list_id: string; item_list_name: string; items: Item[] } }
  view_item: { ecommerce: Ecom }
  add_to_cart: { add_method: AddMethod; ecommerce: Ecom }
  remove_from_cart: { ecommerce: Ecom }
  view_cart: { free_shipping_gap: number; ecommerce: Ecom }
  apply_promo_code: { coupon: string; success: boolean; error_reason?: string }
  begin_checkout: { checkout_type: CheckoutType; ecommerce: Ecom & { coupon?: string } }
  add_contact_info: { user_data: UserData }
  add_shipping_info: { shipping_tier: ShippingTier; user_district: string; ecommerce: Ecom & { shipping: number }; user_data: UserData }
  add_payment_info: { payment_type: PaymentType; ecommerce: Ecom; user_data: UserData }
  purchase: {
    ecommerce: Ecom & { transaction_id: string; affiliation: string; tax: number; shipping: number; coupon?: string; discount?: number; payment_type: PaymentType; shipping_tier: ShippingTier }
    user_data: UserData
  }
  view_promotion: { ecommerce: { promotion_id: string; promotion_name: string; creative_name: string; creative_slot: string } }
  select_promotion: { ecommerce: { promotion_id: string; promotion_name: string; creative_name: string; creative_slot: string } }
  search: { search_term: string; results_count: number; search_location: "header" | "page"; content_ids?: string[] }
  contact_click: { method: ContactMethod; location: string }
  sign_up: { method: "email" | "phone"; user_data?: UserData }
  login: { method: "email" | "phone"; user_data?: UserData }
  sms_opt_in: { source: "checkout" }
  order_track: { success: boolean; order_status?: string }
  review_submit: { item_id: string; rating: number }
  faq_open: { question_id: string; context: "pdp" | "faq" | "home" }
  language_switch: { from: "en" | "bn"; to: "en" | "bn" }
  share: { method: string; item_id?: string }
  form_error: { form_id: "checkout" | "login" | "register" | "track"; field: string; error: "required" | "invalid_format" | "too_short" | "server" }
}
export type EventName = keyof Events

/** Events that are business actions in GA4 terms; the rest are engagement. */
export const ECOMMERCE: EventName[] = ["view_item_list", "select_item", "view_item", "add_to_cart", "remove_from_cart", "view_cart", "begin_checkout", "add_shipping_info", "add_payment_info", "purchase", "view_promotion", "select_promotion"]

/** Deterministic ids where the browser and the backend must agree without talking (plan 5): purchase.KC123, sub.KC123. */
export const purchaseEventId = (displayId: number | string) => `purchase.KC${displayId}`
export const subscribeEventId = (displayId: number | string) => `sub.KC${displayId}`
export const transactionId = (displayId: number | string) => `KC${displayId}`

export const round2 = (n: number) => Math.round(n * 100) / 100
/** Σ price × quantity, after item discounts, without delivery (plan 7.1). */
export const itemsValue = (items: Pick<Item, "price" | "quantity">[]) => round2(items.reduce((s, i) => s + i.price * i.quantity, 0))

export type MetaOut = { name: string; custom: boolean; data: Record<string, unknown>; mirror: boolean }

const META: Partial<Record<EventName, { name: string; custom?: boolean; mirror?: boolean }>> = {
  virtual_page_view: { name: "PageView" },
  view_item: { name: "ViewContent" },
  search: { name: "Search" },
  add_to_cart: { name: "AddToCart" },
  begin_checkout: { name: "InitiateCheckout" },
  add_contact_info: { name: "AddContactInfo", custom: true },
  add_payment_info: { name: "AddPaymentInfo" },
  // the server sends its own copy of these two from the order itself (an order a browser could fake must never count)
  purchase: { name: "Purchase", mirror: false },
  sms_opt_in: { name: "Subscribe", mirror: false },
  contact_click: { name: "Contact" },
  sign_up: { name: "CompleteRegistration" },
}

/** Meta's part of the content: ids and quantities always, names and categories only for products that are not sensitive (plan 6.4). */
function contents(items: Item[]) {
  const sensitive = items.some((i) => i.sensitive)
  const first = items[0]
  return {
    content_type: "product",
    content_ids: items.map((i) => i.item_id),
    contents: items.map((i) => ({ id: i.item_id, quantity: i.quantity, item_price: i.price })),
    num_items: items.reduce((s, i) => s + i.quantity, 0),
    ...(items.length === 1 && first && !sensitive
      ? { content_name: first.item_name, ...(first.item_category ? { content_category: first.item_category } : {}) }
      : sensitive
        ? { content_name: "Product", content_category: "General" }
        : {}),
  }
}

/** The Meta event for one shop event, or null when Meta does not get it (lists, cart edits, promotions...). */
export function metaEvent<K extends EventName>(name: K, p: Events[K]): MetaOut | null {
  const m = META[name]
  if (!m) return null
  const out = (data: Record<string, unknown>): MetaOut => ({ name: m.name, custom: !!m.custom, data, mirror: m.mirror !== false })
  const e = (p as { ecommerce?: Ecom & Record<string, unknown> }).ecommerce
  switch (name) {
    case "virtual_page_view":
    case "add_contact_info":
      return out({})
    case "search": {
      const s = p as Events["search"]
      // the search rows know only the product, not the pack: product ids are the feed's item_group_id, which Meta reads as product_group
      return out({ search_string: s.search_term, content_type: "product_group", ...(s.content_ids?.length ? { content_ids: s.content_ids.slice(0, 10) } : {}) })
    }
    case "contact_click": {
      const c = p as Events["contact_click"]
      return out({ method: c.method, location: c.location })
    }
    case "sign_up":
      return out({ status: true, method: (p as Events["sign_up"]).method })
    case "sms_opt_in":
      return out({ value: 0, currency: CURRENCY })
    case "add_payment_info":
      return out({ ...contents(e!.items), value: e!.value, currency: CURRENCY, payment_type: (p as Events["add_payment_info"]).payment_type })
    case "purchase": {
      const x = (p as Events["purchase"]).ecommerce
      return out({ ...contents(x.items), value: x.value, currency: CURRENCY, order_id: x.transaction_id, shipping: x.shipping, payment_type: x.payment_type })
    }
    default:
      return out({ ...contents(e!.items), value: e!.value, currency: CURRENCY })
  }
}

/** GA4 gets everything except the person: user_data is for ad platforms' matching, never an analytics parameter (plan 7.1). */
export function ga4Params<K extends EventName>(_name: K, p: Events[K]): Record<string, unknown> {
  const { user_data: _u, ecommerce, ...rest } = p as Record<string, unknown> & { ecommerce?: Record<string, unknown> }
  return { ...rest, ...(ecommerce || {}) }
}

/** What Google Ads' conversion tag needs, for the events the owner gave a conversion label. */
export const GOOGLE_ADS_EVENTS = ["purchase", "add_to_cart", "begin_checkout", "contact_click"] as const
export type GoogleAdsEvent = (typeof GOOGLE_ADS_EVENTS)[number]

/** The page an address is (plan 8.6 registry). Paths are the shop's plain public paths (no country code). */
export function pageType(path: string, status404 = false): PageType {
  if (status404) return "404"
  // the part after "?" is not the page: an ad's ?utm_source=… or ?fbclid=… must not turn the home page into "content"
  const p = path.replace(/[?#].*$/, "").replace(/\/+$/, "") || "/"
  if (p === "/") return "home"
  const seg = p.split("/")[1]
  const map: Record<string, PageType> = {
    categories: "category", winter: "collection", collections: "collection", store: "category", products: "product", cart: "cart",
    checkout: "checkout", order: "confirmation", account: "account", track: "track", bundles: "bundles", offers: "offer", lp: "ad_page",
  }
  if (seg === "store" && /[?&]q=/.test(path)) return "search"
  if (seg === "blog") return p.split("/").length > 2 ? "blog_post" : "blog_index"
  return map[seg] || "content"
}

/** A question's id in faq_open: its first words in a-z (English), else its place in the list (a Bangla question has no a-z letters). */
export const faqId = (question: string, n: number) =>
  question.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").trim().split(/\s+/).filter(Boolean).slice(0, 6).join("_") || `q${n + 1}`

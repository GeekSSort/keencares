/** Where a visitor came from: the ad tags the storefront keeps in a cookie and checkout copies to the order (see lib/ads.ts). */
export type Attr = { utm_source?: string; utm_medium?: string; utm_campaign?: string; utm_content?: string; fbclid?: string; gclid?: string; ref?: string } | null
/** An order as the shop reads it from the query graph: its fields are not typed, so this is a bag of properties. */
export type KcOrder = Record<string, any>

/**
 * Everything the shop keeps in an order's metadata (a cart's metadata becomes the order's when it is placed). This was an
 * unwritten schema: 45 `kc_*` keys read as `o.metadata?.kc_x` in 35 files, with `any` in between, so a misspelt key simply
 * read as empty. The type says what each key holds; `metaOf()` gives it to code that wants it; KNOWN_KC_NAMES lists every
 * `kc_` name the repo uses, and order-meta.unit.spec.ts fails on one that is not listed (a typo, or a new key to add here).
 *
 * Never name a key `raw_*`: Medusa treats those as BigNumber and corrupts the key and its sibling. Write with setOrderMeta()
 * (lib/orders.ts), which re-reads before merging.
 */
export type CourierInfo = {
  name: string; consignment_id: string | null; tracking_code: string | null; tracking_url?: string | null
  status: "booked" | "in_transit" | "delivered" | "cancelled" | "returned" | string
  courier_status?: string; fulfillment_id?: string | null; booked_at?: string; delivered_at?: string
}
/** One line of a customer's credit paid back at the till. */
export type DuePayment = { at: string; amount: number; by: "cash" | "bkash" | "card"; staff: string | null }
/** One return taken at the till; `by` is how the money went back ("due" only lowers what the customer owes). */
export type CounterReturn = { at: string; amount: number; by: "cash" | "bkash" | "card" | "due"; staff: string | null; note: string | null; items: { id: string; quantity: number }[] }

/** The pieces of a returned parcel that were added back to the shelf; Undo takes exactly these off again. */
export type Restocked = { at: string; by: string | null; lines: { variant_id: string; quantity: number; title: string }[] }

export type OrderMeta = {
  // where the order stands with the customer and the shop
  kc_confirmation?: "pending" | "confirmed" | "cancelled"
  kc_confirmed_by?: "customer" | "staff"
  kc_confirmed_at?: string
  kc_payment?: "cod" | "prepaid"
  kc_courier?: CourierInfo
  // what the customer and the staff wrote
  kc_note?: string
  kc_staff_note?: string
  // who ordered, and how
  kc_phone?: string
  kc_sms_ok?: boolean
  kc_source?: "web" | "app"
  kc_attr?: Attr
  /** the ad page (Admin > Ad pages) the order was placed on: its id */
  kc_ad_page?: string
  /** what the server needs to send this order's events to Meta and GA4 (storefront savedTracking, lib/ad-events.ts SavedTrack) */
  kc_track?: { m?: boolean; a?: boolean; fbp?: string; fbc?: string; ga_cid?: string; ga_sid?: string; gclid?: string; gbraid?: string; wbraid?: string; ua?: string; ip?: string; url?: string }
  /** which of this order's events the server has sent to the ad platforms, and when (lib/ad-order-events.ts) */
  kc_ad_sent?: { purchase?: string; confirmed?: string; delivered?: string; cancelled?: string; returned?: string }
  /** who sent GA4 its purchase: the order-placed page ("browser") or the server's fallback ("server") */
  kc_ga4_sent?: "browser" | "server"
  // the shop counter
  kc_channel?: "counter"
  kc_counter_payment?: "cash" | "bkash" | "card" | "due"
  kc_counter_parts?: Record<string, number>
  kc_counter_trx?: string | null
  kc_sale_key?: string
  kc_counter_discount?: number
  /** the login that rang the sale up */
  kc_staff?: string | null
  kc_due_paid?: DuePayment[]
  kc_returns?: CounterReturn[]
  kc_offline?: { id: string; receipt: string; sold_at: string; charged: number }
  // reminders already sent (an ISO time)
  kc_refill_sms?: string
  kc_abandoned_sms?: string
  /** a returned parcel's pieces, put back on the shelf by staff (lib/restock.ts) */
  kc_restocked?: Restocked | null
}

/** An order's (or cart's) metadata with the shop's keys typed. Reading only: write with setOrderMeta(). */
export const metaOf = (o: { metadata?: Record<string, any> | null } | null | undefined): OrderMeta => (o?.metadata || {}) as OrderMeta

/** Every kc_ name the repo uses, by what it is stored on. Anything else in the source is a typo or a key to add here. */
export const KNOWN_KC_NAMES = {
  order: ["kc_confirmation", "kc_confirmed_by", "kc_confirmed_at", "kc_payment", "kc_courier", "kc_note", "kc_staff_note", "kc_phone", "kc_sms_ok", "kc_source", "kc_attr", "kc_channel", "kc_counter_payment", "kc_counter_parts", "kc_counter_trx", "kc_sale_key", "kc_counter_discount", "kc_staff", "kc_due_paid", "kc_returns", "kc_offline", "kc_refill_sms", "kc_abandoned_sms", "kc_paid_unplaced", "kc_restocked", "kc_ad_page", "kc_track", "kc_ad_sent", "kc_ga4_sent"],
  product: ["kc_origin", "kc_importer", "kc_net_qty", "kc_mrp", "kc_batch", "kc_expiry", "kc_expiry_at", "kc_refill_days", "kc_highlights", "kc_how_to_use", "kc_ingredients", "kc_warnings", "kc_who", "kc_hidden_no_photo", "kc_faq", "kc_videos", "kc_restricted", "kc_ad_sensitive"],
  category: ["kc_image", "kc_hero_image"],
  variant_or_line: ["kc_cost", "kc_bundle_group", "kc_bundle_id", "kc_bundle_title", "kc_sale", "kc_ad_pack", "kc_old_base"],
  store: ["kc_tax", "kc_couriers", "kc_rules", "kc_crm", "kc_loyalty", "kc_lang", "kc_meta", "kc_seeded", "kc_display", "kc_delivery", "kc_product_page", "kc_shop_details", "kc_tracking", "kc_receipt"],
  user_or_customer: ["kc_role", "kc_pw_changed_at", "kc_phone_unverified", "kc_pin", "kc_pin_at"],
  // not metadata at all: database tables, browser storage keys, cookie names
  other: ["kc_contact", "kc_offer_page", "kc_loyalty_entry", "kc_otp_code", "kc_activity", "kc_review", "kc_checkout", "kc_recent", "kc_helpful", "kc_sid", "kc_ad_lead", "kc_consent", "kc_lists", "kc_last_list", "kc_ud", "kc_buy_now", "kc_bc", "kc_purchase", "kc_sms_optin", "kc_device"],
} as const

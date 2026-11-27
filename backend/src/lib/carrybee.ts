import crypto from "node:crypto"
import { flag, realBaseUrl } from "./flags"
import type { CourierStatus } from "./order-lifecycle"

/**
 * CarryBee (Delivery API v2.0): the parts that are pure. The calls themselves are in couriers.ts, with the other couriers.
 * Source: the API documentation inside the CarryBee merchant panel (Developer > API Documentation, read 27 Nov 2026). Keys are three
 * headers (Client-ID, Client-Secret, Client-Context), a pickup Store ID is needed to book, weight is grams, the cash to collect is whole taka.
 */
const LIVE = "https://developers.carrybee.com"
const SANDBOX = "https://sandbox.carrybee.com"

type Keys = Record<string, string>

/** Real parcels unless sandbox is chosen; a typed "API address" wins (the mock server in tests). */
export const carrybeeBase = (k: Keys) =>
  (realBaseUrl("CarryBee base_url", k.base_url) || (flag("CARRYBEE_SANDBOX", k.sandbox) ? SANDBOX : LIVE)).replace(/\/$/, "")

export const carrybeeHeaders = (k: Keys) => ({
  "Client-ID": k.client_id,
  "Client-Secret": k.client_secret,
  "Client-Context": k.client_context,
  "Content-Type": "application/json",
  Accept: "application/json",
})

// ---------------- statuses ----------------
// The 25 webhook events the documentation lists, without "order.", and what each one says about the parcel. `null` is no news: a failed or
// held attempt, an exchange or a payment moves nothing, and neither does a PART delivery or a paid return ("delivered" records the whole cash).
const EVENTS = new Map<string, CourierStatus | null>([
  ["created", "booked"],
  ["create-failed", null],
  ["updated", null],
  ["pickup-requested", "booked"],
  ["assigned-for-pickup", "booked"],
  ["picked", "in_transit"],
  ["pickup-failed", null],
  ["pickup-cancelled", "cancelled"], // what cancelling the order in CarryBee shows: staff must see it, as with Pathao
  ["at-the-sorting-hub", "in_transit"],
  ["on-the-way-to-central-warehouse", "in_transit"],
  ["at-central-warehouse", "in_transit"],
  ["in-transit", "in_transit"],
  ["received-at-last-mile-hub", "in_transit"],
  ["assigned-for-delivery", "in_transit"],
  ["delivery-on-hold", null],
  ["delivered", "delivered"],
  ["partial-delivery", null],
  ["delivery-failed", null],
  ["returned", "cancelled"],
  ["paid-return", null],
  ["exchange", null],
  ["paid", null],
  ["returned-at-sorting", "cancelled"],
  ["returned-in-transit", "cancelled"],
  ["returned-to-merchant", "cancelled"],
])

// The documentation does not publish the values of the lookup's `transfer_status`, so it is read against the same words ("In Transit",
// "in_transit" and "order.in-transit" are one word). Anything else is no news. The sandbox sends them as words ("Pickup requested").
const word = (raw: unknown) => String(raw ?? "").trim().toLowerCase().replace(/^order\./, "").replace(/[\s_]+/g, "-")
export const mapCarrybee = (raw: unknown): CourierStatus | null => EVENTS.get(word(raw)) ?? null
/** Is this one of the documented words? One that is not gets logged, so it can be added once seen. */
export const carrybeeKnows = (raw: unknown) => EVENTS.has(word(raw))

// ---------------- booking ----------------
type CarrybeeParcel = { invoice: string; name: string; phone: string; address: string; cod: number; note?: string; itemCount: number; description?: string }

/** The body of POST /api/v2/orders. City, zone and area are optional there: CarryBee reads them from the address. */
export const carrybeeOrderBody = (storeId: string, p: CarrybeeParcel) => ({
  store_id: storeId,
  merchant_order_id: p.invoice,
  delivery_type: 1, // normal
  product_type: 1, // parcel
  recipient_name: p.name.slice(0, 99),
  recipient_phone: p.phone,
  recipient_address: p.address.slice(0, 200),
  item_weight: 500, // grams; the same half kilo booked with Pathao
  item_quantity: Math.min(200, Math.max(1, Math.round(p.itemCount))),
  collectable_amount: Math.round(p.cod),
  special_instruction: p.note?.slice(0, 254) || undefined,
  product_description: p.description?.slice(0, 254) || undefined,
})

/** CarryBee's `{ error, message, causes }` as one line staff can act on. */
export function carrybeeProblem(json: any, status: number): string {
  const fallback = `${status === 401 || status === 403 ? "the keys were not accepted" : "the request failed"} (HTTP ${status})`
  const causes = Object.entries(json?.causes || {})
    .map(([field, list]) => `${field} (${(Array.isArray(list) ? list : []).map((c: any) => c?.type).filter(Boolean).join(", ")})`)
    .join("; ")
  return [String(json?.message || fallback).slice(0, 160), causes.slice(0, 200)].filter(Boolean).join(": ")
}

type Store = { id: string; name: string; is_active?: boolean; is_approved?: boolean }
export type StoreCheck = { no_store_id?: boolean; store_problem?: string; stores?: { id: string; name: string }[] }

/** For "Test connection": the keys worked; can the Store ID book? With none or a wrong one, the account's stores are listed to pick from. */
export function carrybeeStoreCheck(stores: Store[], storeId: string): StoreCheck {
  const list = () => stores.slice(0, 20).map((s) => ({ id: String(s.id), name: String(s.name) }))
  if (!storeId) return { no_store_id: true, stores: list() }
  const mine = stores.find((s) => String(s.id) === storeId)
  if (!mine) return { store_problem: `Store ID ${storeId} is not one of your stores`, stores: list() }
  if (mine.is_approved === false) return { store_problem: `Store ${mine.name} is not approved by CarryBee yet` }
  if (mine.is_active === false) return { store_problem: `Store ${mine.name} is switched off in CarryBee` }
  return {}
}

// ---------------- webhook ----------------
export const CARRYBEE_HEADER = "X-CB-Webhook-Integration-Header"
// Where the owner's password may arrive. The panel's pages disagree: "API Documentation" and "Webhook Integration" name the header above,
// "Webhook Events" says every event carries X-Carrybee-Webhook-Signature (and quotes the value in its example). Either one is accepted.
export const CARRYBEE_SECRET_HEADERS = [CARRYBEE_HEADER.toLowerCase(), "x-carrybee-webhook-signature"]

/** Does this header value hold the password? Nothing saved = refuse everything. Compared in constant time. */
export function carrybeeSigned(got: string | string[] | undefined, secret: string): boolean {
  if (!secret || typeof got !== "string" || !got) return false
  const hash = (s: string) => crypto.createHash("sha256").update(s).digest()
  const wanted = hash(secret)
  return [got, got.replace(/^"(.*)"$/, "$1")].some((v) => crypto.timingSafeEqual(hash(v), wanted))
}

/**
 * What goes back in the same header. The two CarryBee pages disagree: "Webhook Integration" shows a value of CarryBee's own that must be
 * returned, "API Documentation" says to return the password. A saved value is sent; with none, the password.
 */
export const carrybeeReply = (reply: string, secret: string) => (reply || "").replace(/[^\x20-\x7e]/g, "").trim() || secret

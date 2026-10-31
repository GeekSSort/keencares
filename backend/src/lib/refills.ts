import { normalizeBdPhone } from "./phone"
import { countsAsSale } from "./finance"

/**
 * Who is about to run out of what. The same rule as the customer's shelf on the website and in the app
 * (storefront/src/lib/util/shelf.ts, app/src/lib/shelf.ts): a pack lasts `product.metadata.kc_refill_days`
 * days, two packs last twice as long, counted from the newest order that had the product. Here the customer
 * is the mobile number, so website orders, guest orders and counter sales of one person count together.
 * Plain functions, checked by __tests__/refills.unit.spec.ts.
 */
export const CONTACT_HOW = ["sms", "whatsapp", "call", "note", "stop", "resume", "followup"] as const
export type ContactHow = (typeof CONTACT_HOW)[number]
/** The ways of getting in touch that count as "this customer was reminded". */
export const REMINDED = ["sms", "whatsapp", "call"]

const DAY = 86_400_000
/** Once a pack ran out this long ago the customer has moved on: no reminder (the shelf drops it too). */
export const GONE_AFTER = 45

export type RefillOrder = {
  id: string; display_id?: number | null; created_at: string | Date; status?: string | null; total?: number | null
  metadata?: Record<string, any> | null
  shipping_address?: { first_name?: string | null; last_name?: string | null; phone?: string | null } | null
  items?: { product_id?: string | null; quantity?: number | null }[] | null
}
export type Refill = {
  phone: string; name: string; product_id: string; order_id: string; display_id: number | null; bought_at: string
  quantity: number; days_left: number; times: number; sms_ok: boolean; counter: boolean; auto_sent: string | null
}
export type Customer = { phone: string; name: string; orders: number; pieces: number; spent: number; first_at: string; last_at: string; counter: number; website: number; trend: number[] }
export type ContactRow = { phone: string; product_id?: string | null; order_id?: string | null; how: string; created_at: string | Date; due_on?: string | null; note?: string | null }

export const phoneOf = (o: RefillOrder) => ((o.metadata?.kc_phone as string) || normalizeBdPhone(o.shipping_address?.phone) || "")
export const nameOf = (o: RefillOrder) => [o.shipping_address?.first_name, o.shipping_address?.last_name].filter((n) => n && !["Walk-in", "customer", "Customer"].includes(n)).join(" ")
const newestFirst = (orders: RefillOrder[]) => orders.filter((o) => countsAsSale(o) && phoneOf(o)).sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))

/** One line per customer and product: days left (negative = ran out that many days ago), soonest first. */
export function refillRows(orders: RefillOrder[], lasts: Map<string, number>, now = Date.now()): Refill[] {
  const rows = new Map<string, Refill>()
  for (const o of newestFirst(orders)) for (const i of o.items || []) {
    const days = i.product_id ? lasts.get(i.product_id) : undefined
    if (!i.product_id || !days) continue
    const phone = phoneOf(o), key = `${phone}|${i.product_id}`
    const seen = rows.get(key)
    if (seen) { seen.times++; seen.name = seen.name || nameOf(o); continue }
    const quantity = Number(i.quantity) || 1
    rows.set(key, {
      phone, name: nameOf(o), product_id: i.product_id, order_id: o.id, display_id: o.display_id ?? null, bought_at: new Date(o.created_at).toISOString(),
      quantity, days_left: Math.ceil(days * quantity - (now - +new Date(o.created_at)) / DAY), times: 1,
      sms_ok: !!o.metadata?.kc_sms_ok, counter: o.metadata?.kc_channel === "counter", auto_sent: (o.metadata?.kc_refill_sms as string) || null,
    })
  }
  return [...rows.values()].filter((r) => r.days_left >= -GONE_AFTER).sort((a, b) => a.days_left - b.days_left)
}

/** Every mobile number that bought something, with what it has spent; most recent buyer first. */
/** Orders per 30 days over the last 6 periods, oldest first: the little line on the customer list. */
export const TREND = 6

export function customerRows(orders: RefillOrder[], now = Date.now()): Customer[] {
  const by = new Map<string, Customer>()
  for (const o of newestFirst(orders)) {
    const phone = phoneOf(o), at = new Date(o.created_at).toISOString()
    const c = by.get(phone) || { phone, name: "", orders: 0, pieces: 0, spent: 0, first_at: at, last_at: at, counter: 0, website: 0, trend: Array(TREND).fill(0) }
    c.name = c.name || nameOf(o)
    c.orders++
    c.pieces += (o.items || []).reduce((n, i) => n + (Number(i.quantity) || 0), 0)
    c.spent = Math.round((c.spent + (Number(o.total) || 0)) * 100) / 100
    const ago = Math.floor((now - +new Date(o.created_at)) / (30 * DAY))
    if (ago >= 0 && ago < TREND) c.trend[TREND - 1 - ago]++
    c.first_at = at // newest first, so the last one seen is the oldest
    if (o.metadata?.kc_channel === "counter") c.counter++; else c.website++
    by.set(phone, c)
  }
  return [...by.values()]
}

/** Numbers that asked not to be reminded: the newest stop / resume line decides. */
export function stoppedPhones(contacts: ContactRow[]) {
  const last = new Map<string, string>()
  for (const c of [...contacts].sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at))) if (c.how === "stop" || c.how === "resume") last.set(c.phone, c.how)
  return new Set([...last].filter(([, how]) => how === "stop").map(([phone]) => phone))
}

/** The newest call / SMS / WhatsApp to each number (notes and stop lines are not "getting in touch"). */
export function lastContacts(contacts: ContactRow[]) {
  const last = new Map<string, { how: string; at: string }>()
  for (const c of contacts) {
    const at = new Date(c.created_at).toISOString(), seen = last.get(c.phone)
    if (REMINDED.includes(c.how) && (!seen || at > seen.at)) last.set(c.phone, { how: c.how, at })
  }
  return last
}

/**
 * Open follow-ups: the newest "followup" line of a number decides (no date = cleared), and a call, SMS or
 * WhatsApp after it finishes it. `due_on` is a Dhaka day, YYYY-MM-DD.
 */
export function openFollowUps(contacts: ContactRow[]) {
  const set = new Map<string, { due_on: string; note: string | null; at: string }>()
  for (const c of [...contacts].sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at))) {
    const at = new Date(c.created_at).toISOString()
    if (c.how === "followup") { if (c.due_on) set.set(c.phone, { due_on: c.due_on, note: c.note || null, at }); else set.delete(c.phone) }
    else if (REMINDED.includes(c.how)) set.delete(c.phone)
  }
  return set
}

/**
 * Did reminding work? Of the reminders of the last `since` days, how many were followed by the same customer
 * buying the same product again within `within` days. Several reminders about one purchase count once.
 */
export function cameBack(contacts: ContactRow[], orders: RefillOrder[], now = Date.now(), since = 90, within = 30) {
  const sales = newestFirst(orders)
  const first = new Map<string, ContactRow>()
  for (const c of [...contacts].sort((a, b) => +new Date(a.created_at) - +new Date(b.created_at))) {
    if (!c.product_id || !REMINDED.includes(c.how) || now - +new Date(c.created_at) > since * DAY) continue
    const key = `${c.phone}|${c.product_id}|${c.order_id || ""}`
    if (!first.has(key)) first.set(key, c)
  }
  let returned = 0
  for (const c of first.values()) {
    const at = +new Date(c.created_at)
    if (sales.some((o) => o.id !== c.order_id && phoneOf(o) === c.phone && +new Date(o.created_at) > at && +new Date(o.created_at) <= at + within * DAY && (o.items || []).some((i) => i.product_id === c.product_id))) returned++
  }
  return { reminded: first.size, returned }
}

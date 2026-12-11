import { MedusaContainer } from "@medusajs/framework/types"
import { saveStoreMeta } from "./store-meta"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { countryPath, storefrontUrl } from "./urls"
import { dhakaDay } from "./dates"
import { normalizeBdPhone } from "./phone"
import { SMS } from "./sms-texts"
import { cameBack, ContactHow, customerRows, lastContacts, openFollowUps, phoneOf, refillRows, REMINDED, stoppedPhones } from "./refills"
import { kc } from "./kc-service"
import { sendSms } from "./sms"
import { readOrders } from "./order-feed"
import { pageAll } from "./courier-sync"
import { websiteShows } from "./website"

/**
 * Admin > Reminders: who is about to run out of what, getting in touch with them, and whether they came back.
 * The rule itself is in lib/refills.ts. Everything is read from the orders, grouped by mobile number, so a
 * guest, an account and a counter customer are one person. Getting in touch writes a kc_contact line.
 *
 * Settings (store.metadata.kc_crm):
 *   auto          the daily job texts customers by itself
 *   days_before   how many days before a pack runs out a customer is due a reminder
 *   counter_sms   also text customers who only gave their number at the counter (they ticked nothing)
 */
export type CrmSettings = { auto: boolean; days_before: number; counter_sms: boolean }
const DEFAULTS: CrmSettings = { auto: true, days_before: 5, counter_sms: false }
/** "Not contacted lately" on All customers: no call, SMS or WhatsApp for this many days. */
const QUIET = 30
/** The one word the customer list shows: asked to stop, a call is due, a call is planned, gone quiet, or fine. */
function customerStatus(c: { stopped: boolean; follow_up: { due_on: string } | null; last_contact: { at: string } | null }, today: string) {
  if (c.stopped) return "stopped"
  if (c.follow_up) return c.follow_up.due_on <= today ? "due" : "planned"
  return !c.last_contact || +new Date(c.last_contact.at) < Date.now() - QUIET * 86_400_000 ? "quiet" : "active"
}
/** The job leaves alone a pack that ran out longer ago than this: the job was off, or "lasts about" is new. */
const LATE = 10

export async function getCrm(container: MedusaContainer): Promise<CrmSettings> {
  const [store] = await container.resolve(Modules.STORE).listStores({}, { take: 1, select: ["id", "metadata"] })
  return { ...DEFAULTS, ...((store?.metadata?.kc_crm as Partial<CrmSettings>) || {}) }
}

export async function saveCrm(container: MedusaContainer, kc_crm: CrmSettings) {
  const stores = container.resolve(Modules.STORE)
  const [store] = await stores.listStores({}, { take: 1, select: ["id", "metadata"] })
  if (!store) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The store is not set up yet")
  await saveStoreMeta(container, { kc_crm })
  return kc_crm
}

type Product = { id: string; title: string; handle: string; thumbnail: string | null; status: string; metadata: Record<string, any> | null; sales_channels?: { id: string }[] | null }

/**
 * Every contact row, newest first. It used to read only the newest 10,000: past that the oldest "stop" rows fell out, so customers who had asked
 * not to be texted were texted again (and the oldest "reminded" rows fell out, so those lines came back as "remind now"). Paged, not capped; past
 * 500,000 rows it throws instead of returning part of the list.
 */
export async function readContacts(container: MedusaContainer) {
  const rows = await pageAll(async (skip, take) => (await kc(container).listContacts({}, { order: { created_at: "DESC", id: "DESC" }, skip, take })) as any[], 1000)
  if (rows.length > 500_000) throw new Error("Too many contact rows to read at once: keep opt-outs in their own table")
  return rows
}

async function load(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const [{ data: products }, orders, contacts, settings, shows] = await Promise.all([
    query.graph({ entity: "product", fields: ["id", "title", "handle", "thumbnail", "status", "metadata", "sales_channels.id"], pagination: { take: 5000 } }),
    // ponytail: reads every order into memory on each page load (it used to stop at the newest 10,000); a summary table when that gets slow
    readOrders(container, {
      fields: ["id", "display_id", "created_at", "status", "total", "metadata", "shipping_address.first_name", "shipping_address.last_name", "shipping_address.phone", "items.product_id", "items.quantity"],
    }),
    readContacts(container),
    getCrm(container),
    websiteShows(container),
  ])
  const byId = new Map((products as Product[]).map((p) => [p.id, p]))
  const lasts = new Map((products as Product[]).filter((p) => Number(p.metadata?.kc_refill_days) > 0).map((p) => [p.id, Number(p.metadata!.kc_refill_days)]))
  return { byId, lasts, orders: orders as any[], contacts: contacts as any[], settings, shows }
}

// a product hidden from the website has no page to open, so its reminder links to the shop instead
const productUrl = (p: Product, shown: boolean) => `${storefrontUrl()}/${countryPath()}${shown ? `/products/${p.handle}` : ""}`

/** Refill lines with everything the page shows: the product, whether a text may be sent, and the last time we got in touch. */
function lines(d: Awaited<ReturnType<typeof load>>) {
  const stopped = stoppedPhones(d.contacts)
  return refillRows(d.orders, d.lasts).map((r) => {
    const p = d.byId.get(r.product_id)!
    // newest first, so the first match is the last time this purchase was followed up
    const last = d.contacts.find((c) => c.phone === r.phone && c.product_id === r.product_id && c.order_id === r.order_id && REMINDED.includes(c.how))
    const contacted = last ? { how: last.how as string, at: new Date(last.created_at).toISOString(), actor: last.actor as string } : r.auto_sent ? { how: "sms", at: r.auto_sent, actor: "auto" } : null
    const is_stopped = stopped.has(r.phone)
    return {
      ...r, title: p.title, thumbnail: p.thumbnail, contacted, stopped: is_stopped,
      can_sms: !is_stopped && (r.sms_ok || (r.counter && d.settings.counter_sms)),
      message: SMS.refill(p.title, productUrl(p, d.shows(p))),
    }
  })
}
export type CrmLine = ReturnType<typeof lines>[number]

const TABS = {
  now: (l: CrmLine, s: CrmSettings) => !l.stopped && !l.contacted && l.days_left <= s.days_before,
  reminded: (l: CrmLine) => !l.stopped && !!l.contacted,
  later: (l: CrmLine, s: CrmSettings) => !l.stopped && !l.contacted && l.days_left > s.days_before,
}
export type CrmTab = keyof typeof TABS | "customers"

const matches = (q: string, ...fields: (string | null | undefined)[]) => !q || fields.some((f) => (f || "").toLowerCase().includes(q))

/** One tab of the Reminders page, with the numbers shown on every tab. */
export async function crmList(container: MedusaContainer, opts: { tab?: CrmTab; q?: string; where?: string; sort?: string; offset?: number; limit?: number }) {
  const d = await load(container)
  const all = lines(d)
  const tab = opts.tab || "now", q = (opts.q || "").trim().toLowerCase(), skip = opts.offset || 0, take = Math.min(opts.limit || 50, 200)
  const customers = customerRows(d.orders)
  const stopped = stoppedPhones(d.contacts), touched = lastContacts(d.contacts), followUps = openFollowUps(d.contacts), today = dhakaDay(new Date())
  const rows = tab === "customers"
    ? customers.map((c) => ({ ...c, stopped: stopped.has(c.phone), last_contact: touched.get(c.phone) || null, follow_up: followUps.get(c.phone) || null }))
      .map((c) => ({ ...c, status: customerStatus(c, today) }))
      .filter((c) => matches(q, c.phone, c.name) && (opts.where === "counter" ? c.counter > 0 : opts.where === "website" ? c.website > 0 : opts.where === "repeat" ? c.orders > 1
        : opts.where === "due" ? !!c.follow_up && c.follow_up.due_on <= today : opts.where === "quiet" ? c.status === "quiet" : true))
      .sort((a, b) => (opts.sort === "spent" ? b.spent - a.spent : opts.sort === "orders" ? b.orders - a.orders : 0)) // already newest buyer first
    : all.filter((l) => TABS[tab](l, d.settings) && matches(q, l.phone, l.name, l.title) && (opts.where === "counter" ? l.counter : opts.where === "website" ? !l.counter : true))
      .sort((a, b) => (tab === "reminded" ? +new Date(b.contacted!.at) - +new Date(a.contacted!.at) : a.days_left - b.days_left))
  const sold = new Set(d.orders.flatMap((o) => (o.items || []).map((i: any) => i.product_id)))
  return {
    tab, rows: rows.slice(skip, skip + take), count: rows.length, offset: skip, limit: take,
    counts: {
      now: all.filter((l) => TABS.now(l, d.settings)).length, reminded: all.filter((l) => TABS.reminded(l)).length, later: all.filter((l) => TABS.later(l, d.settings)).length,
      customers: customers.length, due: [...followUps].filter(([, f]) => f.due_on <= today).length, missing: [...sold].filter((id) => d.byId.has(id) && !d.lasts.has(id)).length,
    },
    settings: d.settings,
    came_back: cameBack(d.contacts, d.orders),
  }
}

/** One customer on one card: what they have spent, what is on their shelf, their last orders and what was said. */
export async function customerCard(container: MedusaContainer, rawPhone: string) {
  const phone = normalizeBdPhone(rawPhone)
  if (!phone) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That mobile number is not valid (01XXXXXXXXX)")
  const d = await load(container)
  const mine = d.orders.filter((o) => phoneOf(o) === phone)
  const [summary] = customerRows(mine)
  if (!summary) throw new MedusaError(MedusaError.Types.NOT_FOUND, `No order has the number ${phone}`)
  return {
    ...summary,
    stopped: stoppedPhones(d.contacts).has(phone),
    last_contact: lastContacts(d.contacts).get(phone) || null,
    follow_up: openFollowUps(d.contacts).get(phone) || null,
    shelf: lines(d).filter((l) => l.phone === phone),
    recent: mine.slice(0, 10).map((o) => ({ id: o.id, display_id: o.display_id, created_at: o.created_at, total: Number(o.total) || 0, canceled: o.status === "canceled", counter: o.metadata?.kc_channel === "counter", pieces: (o.items || []).reduce((n: number, i: any) => n + Number(i.quantity || 0), 0) })),
    log: d.contacts.filter((c) => c.phone === phone).slice(0, 50).map((c) => ({ id: c.id, how: c.how, note: c.note, actor: c.actor, created_at: c.created_at, product: c.product_id ? d.byId.get(c.product_id)?.title || null : null })),
  }
}

/**
 * Records that the shop got in touch (or sends the text itself, for "sms"), keeps a note, or stops / resumes
 * reminders for a number. Returns what the History line should say.
 */
export async function contact(container: MedusaContainer, input: { phone: string; how: ContactHow; product_id?: string | null; order_id?: string | null; note?: string | null; due_on?: string | null }, actor: string) {
  const phone = normalizeBdPhone(input.phone)
  if (!phone) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That mobile number is not valid (01XXXXXXXXX)")
  let about: string | null = null
  if (REMINDED.includes(input.how)) {
    const line = lines(await load(container)).find((l) => l.phone === phone && l.product_id === input.product_id && l.order_id === input.order_id)
    if (!line) throw new MedusaError(MedusaError.Types.NOT_FOUND, "This customer has bought again or the list has changed. Refresh the page.")
    about = line.title
    if (input.how === "sms") {
      if (!line.can_sms) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, line.stopped ? "This customer asked not to be reminded" : "This customer did not agree to SMS. Call or use WhatsApp instead.")
      if (!(await sendSms(container, phone, line.message, "refill"))) throw new MedusaError(MedusaError.Types.UNEXPECTED_STATE, "The SMS could not be sent. Try again, or call.")
    }
  } else if (input.how === "note" && !input.note?.trim()) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Write the note first")
  const row = await kc(container).createContacts({ phone, product_id: about ? input.product_id : null, order_id: about ? input.order_id : null, how: input.how, note: input.note?.trim() || null, due_on: input.how === "followup" ? input.due_on || null : null, actor } as any)
  return { row, phone, about }
}

/** Products customers have bought that have no "lasts about (days)" yet, best sellers first: without it nobody can be reminded. */
export async function missingLasts(container: MedusaContainer, q = "") {
  const d = await load(container)
  const sold = new Map<string, number>()
  for (const o of d.orders) for (const i of o.items || []) if (i.product_id) sold.set(i.product_id, (sold.get(i.product_id) || 0) + Number(i.quantity || 0))
  const word = q.trim().toLowerCase()
  const all = [...d.byId.values()].filter((p) => p.status === "published" && matches(word, p.title))
  const row = (p: Product) => ({ id: p.id, title: p.title, thumbnail: p.thumbnail, sold: sold.get(p.id) || 0, days: d.lasts.get(p.id) || null })
  return {
    // a search also finds the ones already filled in, so a wrong number can be corrected
    items: all.filter((p) => word || !d.lasts.has(p.id)).map(row).sort((a, b) => b.sold - a.sold).slice(0, 100),
    missing: all.filter((p) => !d.lasts.has(p.id)).length, filled: d.lasts.size,
  }
}

/** How long one pack lasts, in days; null clears it (the product then gets no countdown and no reminder). */
export async function setLasts(container: MedusaContainer, productId: string, days: number | null) {
  const products = container.resolve(Modules.PRODUCT)
  const [p] = await products.listProducts({ id: productId }, { take: 1, select: ["id", "title", "metadata"] })
  if (!p) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found")
  const before = Number(p.metadata?.kc_refill_days) || null
  await products.updateProducts(productId, { metadata: { ...(p.metadata || {}), kc_refill_days: days } })
  return { title: p.title, before, days }
}

/**
 * The daily job: one text to each customer who is due a reminder and may be texted. A customer with several
 * products due gets one text (naming the first, linking to their shelf), and all of them are marked reminded.
 */
export async function autoRemind(container: MedusaContainer) {
  const d = await load(container)
  if (!d.settings.auto) return { sent: 0 }
  const due = new Map<string, CrmLine[]>()
  for (const l of lines(d)) if (TABS.now(l, d.settings) && l.can_sms && l.days_left >= -LATE) due.set(l.phone, [...(due.get(l.phone) || []), l])
  let sent = 0
  for (const [phone, mine] of due) {
    const text = mine.length === 1 ? mine[0].message : SMS.refill(mine[0].title, `${storefrontUrl()}/${countryPath()}/account/shelf`)
    // the record first: a text that fails is not sent again every day (staff see it under Reminded and can call)
    for (const l of mine) await kc(container).createContacts({ phone, product_id: l.product_id, order_id: l.order_id, how: "sms", note: null, actor: "auto" } as any)
    if (await sendSms(container, phone, text, "refill")) sent++
  }
  return { sent }
}

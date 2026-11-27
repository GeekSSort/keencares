/**
 * Customer loyalty points. The customer is the mobile number (the same rule as lib/refills.ts),
 * so website orders, guest orders and counter sales of one person all land on one balance.
 *
 *   earn     when an order is DELIVERED (markDelivered in lib/orders.ts) — the moment the sale is
 *            real, so fake COD orders never earn anything. Counter sales deliver at once, so those
 *            points are on the balance before the customer leaves the till.
 *   redeem   the whole balance turns into a single-use voucher code worth taka off (a Medusa
 *            promotion with limit 1), usable in the bag, at checkout and at the till.
 *   adjust   a manual correction by the owner, with a note (Admin > Loyalty).
 *
 * Settings live in store.metadata.kc_loyalty (the kc_rules / kc_crm pattern). The ledger is the
 * kc_loyalty_entry table; rows are only ever added and the balance is their sum.
 * The pure formulas here are checked by src/lib/__tests__/loyalty.unit.spec.ts.
 */
import { MedusaContainer } from "@medusajs/framework/types"
import { saveStoreMeta } from "./store-meta"
import { withKeyLock } from "./key-lock"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { normalizeBdPhone } from "./phone"
import { countsAsSale } from "./finance"
import { kc } from "./kc-service"
// type only, so lib/orders.ts can call awardForOrder without a runtime import cycle
import type { KcOrder } from "./order-meta"
import { readOrders } from "./order-feed"

/** The customer a loyalty balance belongs to: their mobile number, the same rule as orderPhone in lib/orders.ts. */
export const loyaltyPhone = (o: KcOrder) => normalizeBdPhone(o.shipping_address?.phone)
const nameOf = (o: KcOrder) => [o.shipping_address?.first_name, o.shipping_address?.last_name].filter(Boolean).join(" ") || "Customer"

/** Loyalty started on this day; orders delivered before it earn nothing. The owner can move it on the Loyalty page. */
const DEFAULT_SINCE = "2026-10-07"

export type LoyaltySettings = {
  on: boolean
  // spend this many taka on products to earn one point
  earn_per_taka: number
  // what one point is worth when redeemed, in taka
  point_taka: number
  // the smallest balance that can be redeemed
  min_redeem: number
  // YYYY-MM-DD: orders delivered before this day earn nothing
  since: string
}

const DEFAULTS: LoyaltySettings = { on: true, earn_per_taka: 100, point_taka: 1, min_redeem: 500, since: DEFAULT_SINCE }

export async function getLoyalty(container: MedusaContainer): Promise<LoyaltySettings> {
  const [store] = await container.resolve(Modules.STORE).listStores({}, { take: 1, select: ["id", "metadata"] })
  return { ...DEFAULTS, ...((store?.metadata?.kc_loyalty as Partial<LoyaltySettings>) || {}) }
}

export async function saveLoyalty(container: MedusaContainer, patch: Partial<LoyaltySettings>): Promise<LoyaltySettings> {
  const stores = container.resolve(Modules.STORE)
  const [store] = await stores.listStores({}, { take: 1, select: ["id", "metadata"] })
  if (!store) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The store is not set up yet")
  const settings = { ...(await getLoyalty(container)), ...patch }
  await saveStoreMeta(container, { kc_loyalty: settings })
  return settings
}

/**
 * What the order's products sold for: Medusa's item_total, which has discounts taken off and VAT left in (what the
 * customer paid for them) and no delivery. Not `subtotal`: in Medusa 2 that adds delivery and, with tax-inclusive
 * prices, takes the VAT out, so a ৳5,100 order earned 44 points instead of 51.
 */
export function spendBase(o: { item_total?: number | null }) {
  return Math.max(0, Number(o.item_total) || 0)
}

/** Points earned for a spend: one point per `earn_per_taka` taka, rounded down. */
export function pointsFor(spend: number, s: Pick<LoyaltySettings, "earn_per_taka">) {
  if (s.earn_per_taka <= 0) return 0
  return Math.floor(Math.max(0, spend) / s.earn_per_taka)
}

export type LedgerEntry = { phone: string; order_id?: string | null; kind: string; points: number; code?: string | null; name?: string | null }

/** A phone's balance: the sum of its ledger rows. */
export function balanceOf(entries: LedgerEntry[]) {
  return entries.reduce((s, e) => s + (Number(e.points) || 0), 0)
}

/** What a balance redeems for. null while it is under the milestone. */
export function voucherTaka(balance: number, s: Pick<LoyaltySettings, "point_taka" | "min_redeem">) {
  if (balance < s.min_redeem) return null
  return Math.max(0, balance) * s.point_taka
}

/** Voucher codes: KCL- plus six unambiguous characters (no I, L, O, 0 or 1). */
export function newVoucherCode() {
  const chars = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
  let six = ""
  for (let i = 0; i < 6; i++) six += chars[Math.floor(Math.random() * chars.length)]
  return `KCL-${six}`
}

/**
 * Awards the points for one delivered order, if it earns any. Safe to called twice: an order is
 * only ever awarded once per phone. Expects a full order (the fields of getOrder — both callers,
 * markDelivered and the backfill job, fetch one). Returns the new row, or null when nothing was awarded.
 */
export async function awardForOrder(container: MedusaContainer, o: KcOrder) {
  const s = await getLoyalty(container)
  if (!s.on) return null
  if (!countsAsSale(o)) return null
  const phone = loyaltyPhone(o)
  if (!phone) return null
  if (o.item_total == null) return null
  if (new Date(o.created_at) < new Date(`${s.since}T00:00:00+06:00`)) return null
  const points = pointsFor(spendBase(o), s)
  if (points <= 0) return null
  // One award per order at a time: the delivery, the hand-marking and the 30-minute backfill could all reach this for the same order together,
  // each "listed, found nothing, inserted" and the points were awarded twice (and points turn into vouchers). The check is made inside the lock.
  return withKeyLock(`loyalty-award:${o.id}`, async () => {
    const had = await kc(container).listLoyaltyEntries({ phone, order_id: o.id, kind: "earn" }, { take: 1 })
    if (had.length) return null
    const created = await kc(container).createLoyaltyEntries({
      phone,
      customer_id: o.customer_id || null,
      order_id: o.id,
      kind: "earn",
      points,
      taka: spendBase(o),
      name: nameOf(o),
    } as any)
    return Array.isArray(created) ? created[0] : created
  })
}

/** Pure: how many points to take back for a refund, never more than the order earned that has not already been taken back. */
export function pointsToReverse(refundTaka: number, earnedForOrder: number, alreadyReversed: number, s: Pick<LoyaltySettings, "earn_per_taka">): number {
  const wanted = pointsFor(refundTaka, s)
  return Math.max(0, Math.min(wanted, earnedForOrder - alreadyReversed))
}

/**
 * A return at the till refunds money, and the points the order earned stay with the customer, who can turn them into a voucher. Takes back the share
 * that belongs to the refunded money, never more than the order earned and never twice (a negative `adjust` row on the order, with a note).
 * Returns the points taken back (0 when the programme is off or the order earned nothing).
 */
export async function reversePointsForReturn(container: MedusaContainer, input: { phone: string | null | undefined; order_id: string; display_id?: number | string; refundTaka: number; actor?: string | null }): Promise<number> {
  const s = await getLoyalty(container)
  const phone = normalizeBdPhone(input.phone)
  if (!s.on || !phone || input.refundTaka <= 0) return 0
  return withKeyLock(`loyalty:${phone}`, async () => {
    const rows = (await kc(container).listLoyaltyEntries({ phone, order_id: input.order_id }, {})) as any[]
    const earned = rows.filter((r) => r.kind === "earn").reduce((t, r) => t + Number(r.points || 0), 0)
    const reversed = -rows.filter((r) => r.kind === "adjust" && Number(r.points) < 0).reduce((t, r) => t + Number(r.points || 0), 0)
    const points = pointsToReverse(input.refundTaka, earned, reversed, s)
    if (points <= 0) return 0
    await kc(container).createLoyaltyEntries({ phone, order_id: input.order_id, kind: "adjust", points: -points, note: `Return on KC-${input.display_id ?? input.order_id}`, actor: input.actor || null } as any)
    return points
  })
}

/**
 * The safety net for the award above (jobs/loyalty-backfill.ts): delivered orders since the
 * starting day that have no earn row yet. Reads the newest 10,000 orders into memory; move to
 * SQL when the shop passes that.
 */
export async function backfillLoyalty(container: MedusaContainer) {
  const s = await getLoyalty(container)
  if (!s.on) return 0
  // every completed order, however many: past the old 10,000 cap the oldest delivered orders were never awarded
  const data = await readOrders(container, {
    fields: ["id", "created_at", "status", "item_total", "metadata", "customer_id", "shipping_address.first_name", "shipping_address.last_name", "shipping_address.phone"],
    filters: { status: "completed" },
  })
  let awarded = 0
  for (const o of data as KcOrder[]) {
    try {
      if (await awardForOrder(container, o)) awarded++
    } catch {
      // the next run tries again; an award must never break the sweep
    }
  }
  return awarded
}

/**
 * Turns a phone's whole balance into one single-use voucher. The promotion is created first: if
 * anything fails after it, the customer holds a code the ledger does not know — the owner can
 * delete it in Discount codes, and no points were taken.
 */
export async function redeemBalance(
  container: MedusaContainer,
  input: { phone: string; customer_id?: string | null; name?: string | null; actor?: string | null }
) {
  const s = await getLoyalty(container)
  if (!s.on) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Loyalty points are not being given right now")
  const phone = normalizeBdPhone(input.phone)
  if (!phone) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That is not a valid mobile number")
  // one redeem per number at a time: two presses (the storefront, or the till and the storefront) each read the whole balance, each made a
  // voucher and each wrote a negative row, so the points were spent twice and the balance went below zero
  return withKeyLock(`loyalty:${phone}`, () => redeemNow(container, s, phone, input))
}

async function redeemNow(container: MedusaContainer, s: LoyaltySettings, phone: string, input: { customer_id?: string | null; name?: string | null; actor?: string | null }) {
  const entries = (await kc(container).listLoyaltyEntries({ phone }, {})) as LedgerEntry[]
  const balance = balanceOf(entries)
  const taka = voucherTaka(balance, s)
  if (taka === null) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `A balance reaches the voucher at ${s.min_redeem} points; this number has ${balance}`)
  const code = newVoucherCode()
  await container.resolve(Modules.PROMOTION).createPromotions({
    code,
    type: "standard",
    status: "active",
    is_automatic: false,
    // the voucher's taka come off the price the customer sees; without this Medusa adds VAT on top (৳544 took ৳625.60)
    is_tax_inclusive: true,
    limit: 1,
    application_method: { type: "fixed", target_type: "items", allocation: "across", value: taka, currency_code: "bdt" },
  } as any)
  await kc(container).createLoyaltyEntries({
    phone,
    customer_id: input.customer_id || null,
    kind: "redeem",
    points: -balance,
    taka,
    code,
    name: input.name || null,
    actor: input.actor || null,
  } as any)
  return { code, points: balance, taka }
}

/** Balances per phone, for the admin list. A phone's name is the newest one any of its rows saw. */
export function byPhone(entries: (LedgerEntry & { created_at?: string | Date })[]) {
  const rows = new Map<string, { phone: string; name: string | null; points: number; last_at: string | null }>()
  for (const e of entries) {
    const row = rows.get(e.phone) || { phone: e.phone, name: null, points: 0, last_at: null }
    row.points += Number(e.points) || 0
    const at = e.created_at ? new Date(e.created_at).toISOString() : null
    if (at && (!row.last_at || at >= row.last_at)) {
      row.last_at = at
      if (e.name) row.name = e.name
    } else if (!row.name && e.name) {
      row.name = e.name
    }
    rows.set(e.phone, row)
  }
  return [...rows.values()].sort((a, b) => b.points - a.points)
}

/** One number's balance for the till and the customer lookup: null while the programme is off. */
export async function loyaltyForPhone(container: MedusaContainer, rawPhone: string) {
  const phone = normalizeBdPhone(rawPhone)
  if (!phone) return null
  const s = await getLoyalty(container)
  if (!s.on) return null
  const balance = balanceOf((await kc(container).listLoyaltyEntries({ phone }, {})) as LedgerEntry[])
  return { points: balance, value: voucherTaka(balance, s), min_redeem: s.min_redeem, point_taka: s.point_taka }
}

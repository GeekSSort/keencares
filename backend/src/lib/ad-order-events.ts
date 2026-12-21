import { MedusaContainer } from "@medusajs/framework/types"
import { isCounterOrder } from "./counter-rules"
import { readOrders } from "./order-feed"
import { stageOf } from "./order-lifecycle"
import { setOrderMeta } from "./orders"
import { storefrontUrl } from "./urls"
import {
  AD_ORDER_FIELDS, factsFor, purchaseCapi, purchaseGa4, readAdOrder, sendGa4, sendMeta, stageCapi, stageGa4, stagesDue,
  type AdOrder, type SavedTrack, type Stage,
} from "./ad-events"
import { trackingConfig } from "./tracking-settings"

/**
 * When the server sends an order's events (lib/ad-events.ts builds them):
 *   - order.placed (subscriber ad-purchase.ts): Meta's Purchase, at once.
 *   - every 10 minutes (job kc-ad-events): GA4's purchase for orders 30 minutes to 3 days old whose page never told the shop it sent one
 *     (`kc_ga4_sent`), and the cash-on-delivery stages each order has reached since the last run (`kc_ad_sent`), for orders placed on or
 *     after the owner's start day (`since`) and in the last 120 days.
 * Counter sales and app orders without a website consent are left out; a shopper who refused ads (`kc_track.m === false`) is never sent to
 * Meta, one who refused statistics (`a === false`) never to GA4. Marks are written with setOrderMeta (re-reads first). Never throws.
 */
/** The start of a Dhaka day ("2026-12-20"). */
const dayStart = (day: string) => new Date(`${day}T00:00:00+06:00`)
type Log = { info: (m: string) => void; warn: (m: string) => void }
const track = (o: AdOrder): SavedTrack => (o.metadata?.kc_track as SavedTrack) || {}
const wantsMeta = (o: AdOrder) => track(o).m !== false
const wantsGa4 = (o: AdOrder) => track(o).a !== false

export async function sendPurchase(container: MedusaContainer, orderId: string, log?: Log) {
  const c = await trackingConfig(container)
  if (!c.pixel || !c.capiToken) return
  const o = await readAdOrder(container, orderId)
  if (!o || isCounterOrder(o) || !wantsMeta(o) || o.metadata?.kc_ad_sent?.purchase) return
  const facts = await factsFor(container, [o])
  if (await sendMeta(c, [purchaseCapi(o, facts, storefrontUrl())], log)) {
    await setOrderMeta(container, o as any, { kc_ad_sent: { ...(o.metadata?.kc_ad_sent || {}), purchase: new Date().toISOString() } })
  }
}

/** The order-placed page sent GA4 its purchase: the server will not send another (POST /store/kc/ad-events/ack). */
export async function ackGa4(container: MedusaContainer, orderId: string) {
  const o = await readAdOrder(container, orderId)
  if (!o || o.metadata?.kc_ga4_sent) return
  await setOrderMeta(container, o as any, { kc_ga4_sent: "browser" })
}

export async function sweepAdEvents(container: MedusaContainer, log?: Log, now = new Date()) {
  const c = await trackingConfig(container)
  const meta = !!(c.pixel && c.capiToken)
  const ga4 = !!(c.ga4 && c.ga4Secret)
  const out = { ga4_purchases: 0, stages: 0 }
  if (!meta && !ga4) return out
  const start = new Date(Math.max(now.getTime() - 120 * 86400_000, c.since ? dayStart(c.since).getTime() : now.getTime() - 3 * 86400_000))
  const orders = ((await readOrders(container, { fields: [...AD_ORDER_FIELDS, "status"], filters: { created_at: { $gte: start } } })) as AdOrder[]).filter((o) => !isCounterOrder(o))
  if (!orders.length) return out
  const facts = await factsFor(container, orders)

  for (const o of orders) {
    const age = now.getTime() - new Date(o.created_at).getTime()
    const patch: Record<string, unknown> = {}
    // GA4's purchase, when the browser's never came
    if (ga4 && wantsGa4(o) && !o.metadata?.kc_ga4_sent && age > 30 * 60_000 && age < 72 * 3600_000) {
      if ((await sendGa4(c, purchaseGa4(o, facts), log)).ok) { patch.kc_ga4_sent = "server"; out.ga4_purchases++ }
    }
    // the cash-on-delivery stages, each once, only for orders from the start day on
    const sent: Partial<Record<Stage, string>> = { ...(o.metadata?.kc_ad_sent || {}) }
    if (c.since && new Date(o.created_at).getTime() >= dayStart(c.since).getTime()) {
      const due = stagesDue(stageOf(o as any), sent)
      for (const s of due) {
        const toMeta = meta && wantsMeta(o) ? await sendMeta(c, [stageCapi(o, s, facts, now)], log) : false
        const toGa4 = ga4 && wantsGa4(o) ? (await sendGa4(c, stageGa4(o, s, facts), log)).ok : false
        // marked when it went somewhere, or when nothing would take it (refused, or that platform not set up): never retried forever
        if (toMeta || toGa4 || ((!meta || !wantsMeta(o)) && (!ga4 || !wantsGa4(o)))) { sent[s] = now.toISOString(); out.stages++ }
      }
      if (due.length) patch.kc_ad_sent = sent
    }
    if (Object.keys(patch).length) await setOrderMeta(container, o as any, patch).catch((e) => log?.warn(`[ad-events] ${o.id}: ${e.message}`))
  }
  return out
}

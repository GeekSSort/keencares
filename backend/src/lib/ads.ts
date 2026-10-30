import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { dhakaDay, dhakaMidnight } from "./bd"
import { isCounterOrder } from "./counter"
import { costPerOrder, countsAsSale, roas } from "./finance"
import { joinMeta, metaReport } from "./meta-ads"
import { kc } from "./reviews"

/**
 * Admin > Ads: which ads brought which orders. The storefront saves where a visitor came from in a cookie
 * (modules/layout/components/attribution) and checkout copies it to the order as `metadata.kc_attr`.
 * Facebook adds `fbclid` and Google Ads `gclid` to ad clicks by itself; the campaign name needs `utm_campaign`
 * on the ad's web address. Facebook posts and ads both carry `fbclid`, so only `utm_medium` tells a free post apart.
 * Plain functions, checked by __tests__/ads.unit.spec.ts.
 */
export type Attr = { utm_source?: string; utm_medium?: string; utm_campaign?: string; utm_content?: string; fbclid?: string; gclid?: string; ref?: string } | null
export type Channel = "facebook" | "facebook_free" | "google_ads" | "search" | "other" | "direct"
export const CHANNEL_LABEL: Record<Channel, string> = { facebook: "Facebook / Instagram ads", facebook_free: "Facebook (free)", google_ads: "Google Ads", search: "Search (free)", other: "Other sites", direct: "Direct / unknown" }
/** The channels that cost money: the ones the ads report compares with what was spent. */
export const PAID: Channel[] = ["facebook", "google_ads"]

const FREE_MEDIUM = /organic|social|post|share|page|bio/
const PAID_MEDIUM = /cpc|ppc|paid|display|ad/

export function channelOf(attr: Attr | undefined): Channel {
  if (!attr) return "direct"
  const s = (attr.utm_source || "").toLowerCase(), m = (attr.utm_medium || "").toLowerCase(), r = (attr.ref || "").toLowerCase()
  if (attr.gclid) return "google_ads"
  if (attr.fbclid || /^(facebook|fb|ig|instagram|meta)/.test(s) || /(facebook|instagram)\./.test(r)) return FREE_MEDIUM.test(m) && !PAID_MEDIUM.test(m) ? "facebook_free" : "facebook"
  if (s.startsWith("google")) return PAID_MEDIUM.test(m) || attr.utm_campaign ? "google_ads" : "search"
  if (/(^|\.)(google|bing|duckduckgo|yahoo)\./.test(r)) return "search"
  return s || r ? "other" : "direct"
}

export type AdOrder = { total: number; counts: boolean; attr?: Attr }
type Row = { orders: number; kept: number; cancelled: number; sales: number }
const blank = (): Row => ({ orders: 0, kept: 0, cancelled: 0, sales: 0 })
const add = (row: Row, o: AdOrder) => { row.orders++; if (o.counts) { row.kept++; row.sales += o.total } else row.cancelled++ }
const done = (row: Row) => ({ ...row, sales: Math.round(row.sales * 100) / 100, cancel_rate: row.orders ? Math.round((row.cancelled / row.orders) * 100) : 0, average: row.kept ? Math.round(row.sales / row.kept) : 0 })

/** Orders grouped by channel and by campaign, and what the paid channels brought for the money spent on ads. */
export function adsReport(orders: AdOrder[], spend: number) {
  const channels = new Map<Channel, Row>(), campaigns = new Map<string, Row & { channel: Channel; campaign: string }>()
  for (const o of orders) {
    const channel = channelOf(o.attr)
    add(channels.get(channel) || channels.set(channel, blank()).get(channel)!, o)
    const campaign = (o.attr?.utm_campaign || "").trim()
    if (campaign) {
      const key = `${channel}|${campaign}`
      add(campaigns.get(key) || campaigns.set(key, { ...blank(), channel, campaign }).get(key)!, o)
    }
  }
  const paid = blank()
  for (const c of PAID) { const r = channels.get(c); if (r) { paid.orders += r.orders; paid.kept += r.kept; paid.cancelled += r.cancelled; paid.sales += r.sales } }
  const rank = (a: { sales: number }, b: { sales: number }) => b.sales - a.sales
  return {
    channels: [...channels].map(([channel, r]) => ({ channel, label: CHANNEL_LABEL[channel], paid: PAID.includes(channel), ...done(r) })).sort(rank),
    campaigns: [...campaigns.values()].map((r) => ({ ...done(r), channel: r.channel, campaign: r.campaign, label: CHANNEL_LABEL[r.channel] })).sort(rank),
    ads: { ...done(paid), spend, roas: roas(paid.sales, spend), cost_per_order: costPerOrder(spend, paid.kept) },
    tagged: orders.filter((o) => o.attr).length, total: orders.length,
  }
}

/** The report for the last `days` Dhaka days: website orders (the till has no ad) and the Expenses entered as "ads" in the same days. */
export async function loadAds(container: MedusaContainer, days: number) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const from = dhakaMidnight(days - 1)
  const { data } = await query.graph({ entity: "order", fields: ["id", "created_at", "total", "status", "metadata"], filters: { created_at: { $gte: from } } as any, pagination: { take: 10000, order: { created_at: "DESC" } } })
  const spent = await kc(container).listExpenses({ spent_on: { $gte: dhakaDay(from) }, category: "ads" } as any, { take: 5000, select: ["amount"] })
  const orders = (data as any[]).filter((o) => !isCounterOrder(o)).map((o): AdOrder => ({ total: Number(o.total) || 0, counts: countsAsSale(o), attr: (o.metadata?.kc_attr as Attr) || null }))
  const report = adsReport(orders, spent.reduce((s, e) => s + Number(e.amount), 0))
  const m = await metaReport(container, days)
  // Meta's side next to the real orders: per campaign by name, and what Facebook's real sales returned for Meta's spend
  const meta = !m.connected ? m : "error" in m ? m : {
    ...m, rows: joinMeta(m.rows, report.campaigns),
    roas: m.totals.spend_bdt === null ? null : roas(report.channels.find((c) => c.channel === "facebook")?.sales ?? 0, m.totals.spend_bdt),
  }
  return { days, ...report, meta }
}

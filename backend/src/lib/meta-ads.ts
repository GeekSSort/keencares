import { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { dhakaDay, dhakaMidnight } from "./dates"
import { open, seal } from "./courier-settings"
import { roas } from "./finance"

/**
 * Meta (Facebook / Instagram) ads numbers for Admin > Ads: what Meta says was spent, clicked and bought per campaign,
 * read from the Marketing API (Insights). The owner saves an ad account id and an access token with `ads_read` on the
 * Ads page; they live in store.metadata.kc_meta, the token encrypted like the courier keys and never sent back to the
 * browser (.env META_ADS_TOKEN / META_AD_ACCOUNT_ID are the fallback). Meta bills in the account's currency, often USD
 * in Bangladesh, so an account that is not in BDT needs a taka rate. Plain functions are checked by __tests__/meta-ads.unit.spec.ts.
 */
const VERSION = () => process.env.META_GRAPH_VERSION || "v25.0"
const BUY = ["omni_purchase", "purchase", "offsite_conversion.fb_pixel_purchase"]
const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100

export const accountId = (v: string) => (v || "").replace(/\D/g, "")
export type MetaRow = { campaign: string; spend: number; impressions: number; clicks: number; reach: number; purchases: number }

/** Insights rows as Meta sends them (numbers as strings, purchases inside `actions`) to plain numbers, in the account's currency. */
export function parseInsights(data: any[]): MetaRow[] {
  return (data || []).map((r) => {
    const actions: { action_type: string; value: string }[] = r.actions || []
    const buy = BUY.map((t) => actions.find((a) => a.action_type === t)).find(Boolean)
    return { campaign: String(r.campaign_name || "").trim(), spend: Number(r.spend) || 0, impressions: Number(r.impressions) || 0, clicks: Number(r.clicks) || 0, reach: Number(r.reach) || 0, purchases: Number(buy?.value) || 0 }
  })
}
/** Taka for an amount in the account's currency; null when it is not taka and no rate was saved. */
export const toTaka = (amount: number, currency: string, rate: number | null) => (currency === "BDT" ? round2(amount) : rate ? round2(amount * rate) : null)

type Real = { campaign: string; channel: string; orders: number; kept: number; cancelled: number; sales: number; cancel_rate: number }
/** Each Meta campaign with the real orders of the same name (the ad's utm_campaign), and what each taka of it brought back. */
export function joinMeta(rows: (MetaRow & { spend_bdt: number | null })[], real: Real[]) {
  const mine = new Map(real.filter((c) => c.channel === "facebook").map((c) => [c.campaign.toLowerCase(), c]))
  return rows.map((r) => {
    const m = mine.get(r.campaign.toLowerCase()) || null
    return { ...r, real: m && { orders: m.orders, kept: m.kept, cancelled: m.cancelled, sales: m.sales, cancel_rate: m.cancel_rate }, roas: m && r.spend_bdt !== null ? roas(m.sales, r.spend_bdt) : null }
  })
}

// ---------------- settings ----------------
type Saved = { token?: string; account?: string; rate?: number }
async function store(container: MedusaContainer) {
  const stores = container.resolve(Modules.STORE)
  const [s] = await stores.listStores({}, { take: 1, select: ["id", "metadata"] })
  if (!s) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The store is not set up yet")
  return { stores, store: s, saved: (s.metadata?.kc_meta as Saved) || {} }
}
export async function metaConfig(container: MedusaContainer) {
  const { saved } = await store(container)
  const token = open(saved.token), rate = Number(saved.rate) > 0 ? Number(saved.rate) : null
  return { token: token || process.env.META_ADS_TOKEN || "", account: accountId(saved.account || process.env.META_AD_ACCOUNT_ID || ""), rate, token_source: token ? "saved" : process.env.META_ADS_TOKEN ? "env" : "none" }
}
/** For the Ads page: whether it is connected, never the token itself. */
export async function metaView(container: MedusaContainer) {
  const c = await metaConfig(container)
  return { connected: !!(c.token && c.account), account: c.account, rate: c.rate, token_source: c.token_source }
}
export async function saveMeta(container: MedusaContainer, ch: { token?: string; account?: string; rate?: number | null; clear?: boolean }) {
  const { stores, store: s, saved } = await store(container)
  let next: Saved = { ...saved }
  const changed: string[] = []
  if (ch.clear) { next = {}; changed.push("everything saved here") }
  else {
    if (ch.token?.trim() && ch.token.trim() !== open(saved.token)) { next.token = seal(ch.token.trim()); changed.push("token") }
    if (ch.account !== undefined && accountId(ch.account) !== accountId(saved.account || "")) { next.account = accountId(ch.account) || undefined; changed.push("account") }
    if (ch.rate !== undefined && (ch.rate || undefined) !== saved.rate) { next.rate = ch.rate || undefined; changed.push("rate") }
  }
  await stores.updateStores(s.id, { metadata: { ...(s.metadata || {}), kc_meta: next } })
  cache.clear()
  return changed
}

// ---------------- Marketing API ----------------
async function graph(path: string, token: string, params: Record<string, string> = {}) {
  const url = path.startsWith("http") ? path : `https://graph.facebook.com/${VERSION()}/${path}?${new URLSearchParams(params)}`
  const res = await fetch(url, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) })
  const json: any = await res.json().catch(() => ({}))
  if (!res.ok || json.error) throw new Error(json.error?.message || `Meta answered ${res.status}`)
  return json
}
/** One harmless call with the saved keys: the account's name and currency, or Meta's own message. */
export async function testMeta(container: MedusaContainer) {
  const c = await metaConfig(container)
  if (!c.token || !c.account) throw new Error("Add the ad account id and the access token first")
  const a = await graph(`act_${c.account}`, c.token, { fields: "name,currency,account_status" })
  return { name: String(a.name || ""), currency: String(a.currency || ""), active: a.account_status === 1 }
}

// ponytail: 15 min in this process; Meta's own numbers lag a few hours anyway. Cleared on save.
const cache = new Map<string, { at: number; value: any }>()
async function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key)
  if (hit && Date.now() - hit.at < 15 * 60_000) return hit.value
  const value = await load()
  cache.set(key, { at: Date.now(), value })
  return value
}

/** Meta's campaigns for the last `days` Dhaka days. Never throws: a problem comes back as `error` so the page can show it. */
export async function metaReport(container: MedusaContainer, days: number) {
  try {
    const c = await metaConfig(container)
    if (!c.token || !c.account) return { connected: false as const }
    const { currency, rows } = await cached(`${c.account}|${days}`, async () => {
      const { currency } = await testMeta(container)
      let page = await graph(`act_${c.account}/insights`, c.token, { level: "campaign", fields: "campaign_name,spend,impressions,clicks,reach,actions", limit: "200", time_range: JSON.stringify({ since: dhakaDay(dhakaMidnight(days - 1)), until: dhakaDay(new Date()) }) })
      const data: any[] = [...(page.data || [])]
      for (let i = 0; i < 4 && page.paging?.next; i++) { page = await graph(page.paging.next, c.token); data.push(...(page.data || [])) }
      return { currency, rows: parseInsights(data) }
    })
    const withTaka = rows.map((r) => ({ ...r, spend_bdt: toTaka(r.spend, currency, c.rate) }))
    const needsRate = currency !== "BDT" && !c.rate
    const sum = (f: (r: (typeof withTaka)[number]) => number) => withTaka.reduce((s, r) => s + f(r), 0)
    return {
      connected: true as const, currency, needs_rate: needsRate, rows: withTaka,
      totals: { spend: round2(sum((r) => r.spend)), spend_bdt: needsRate ? null : round2(sum((r) => r.spend_bdt ?? 0)), clicks: sum((r) => r.clicks), impressions: sum((r) => r.impressions), purchases: sum((r) => r.purchases) },
    }
  } catch (e: any) {
    return { connected: true as const, error: String(e?.message || "Could not reach Meta") }
  }
}

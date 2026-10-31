import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ArrowRightMini, Cash, ChartBar, CurrencyDollar, PlusMini, ShoppingBag } from "@medusajs/icons"
import { Button, Badge, Container, Skeleton, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { Link } from "react-router-dom"
import { LoadError, PageHead, Pills } from "../../components/kc"
import { taka } from "../../lib/kc"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

type Sum = { total: number; orders: number }
type Day = { date: string; online: number; counter: number; orders: number }
type Profit = { sales: number; cost: number; profit: number; margin: number; units: number; unknown_units: number; unknown_sales: number }
type Earned = { title: string; thumbnail: string | null; units: number; sales: number; cost: number; profit: number }
type Shelf = { product_id: string; title: string; thumbnail: string | null; stocked: number; value: number | null; expiry: string | null; sold: number; days?: number; counted: boolean; pieces?: number | null }
type TaxPeriod = { month: string; orders: number; sales: number; collected: number; paid: number; to_pay: number; credit: number }
type Data = {
  tax: { settings: { on: boolean; name: string; rate: number; included: boolean }; this_month: TaxPeriod; last_month: TaxPeriod }
  attention: {
    expired: Shelf[]; expiring: Shelf[]; out: Shelf[]; not_selling: Shelf[]
    expired_count: number; expiring_count: number; out_count: number; not_selling_count: number; with_expiry: number; products: number
  }
  today_split: { online: number; counter: number; refunds: number }
  money: { drawer: number; cod_due: { total: number; orders: number }; supplier_due: number; customer_due?: { total: number; customers: number }; expenses_month: number; stock_value: number; stock_units: number }
  lost: { orders: number; all: number }
  kpis: {
    net_today: number; net_month: number; orders_today: { all: number; counter: number }
    rates: { placed: number; confirmed: number; refused: number; delivered: number; returned: number; cancelled: number; confirmation_rate: number | null; delivery_rate: number | null; cancellation_rate: number | null }
  }
  setup: { products: number; without_cost: number }
  profit: { today: Profit; week: Profit; month: Profit; expenses: number; written_off?: number; net: number; costed: number; best: Earned[]; losing: Earned[] }
  today: Sum; yesterday: Sum; week: Sum; month: Sum; month_counter: Sum; days: Day[]
  waiting: { to_confirm: number; to_ship: number; in_transit: number }
  support: { open: number; overdue: number }; reviews_pending: number
  top_products: { title: string; thumbnail: string | null; units: number; value: number }[]
  stock: { counted: number; out: number; low: { product_id: string; title: string; thumbnail: string | null; available: number }[] }
}

const short = (n: number) => (n >= 100000 ? `৳${(n / 100000).toFixed(n >= 1000000 ? 0 : 1)}L` : n >= 1000 ? `৳${Math.round(n / 1000)}k` : `৳${Math.round(n)}`)
const dayLabel = (iso: string, long = false) => new Date(iso + "T00:00:00Z").toLocaleDateString("en-GB", long ? { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" } : { day: "numeric", month: "short", timeZone: "UTC" })

/**
 * Daily sales for the last 14 days, website and counter stacked. Two series, so the two colours are a fixed pair
 * that stays apart for colour-blind readers (checked with the dataviz palette validator against both surfaces);
 * the legend, the tooltip and the table view mean colour is never the only way to tell them apart.
 */
const VIZ_CSS = `
.kc-viz{--s-online:#00873F;--s-counter:#2a78d6;--grid:var(--border-base)}
.dark .kc-viz{--s-online:#2FA866;--s-counter:#3987e5}
.kc-viz .col:focus-visible{outline:none}
.kc-viz .col:hover .hit,.kc-viz .col:focus-visible .hit{fill:var(--bg-subtle-hover)}
`
const SERIES = [{ key: "online", label: "Website", bn: "ওয়েবসাইট", color: "var(--s-online)" }, { key: "counter", label: "Counter", bn: "কাউন্টার", color: "var(--s-counter)" }] as const

function SalesChart({ days }: { days: Day[] }) {
  const tt = useT()
  const [at, setAt] = useState<number | null>(null)
  const W = 720, H = 220, left = 44, bottom = 24, top = 8
  const max = Math.max(...days.map((d) => d.online + d.counter), 1)
  // a round top for the axis: 1, 2 or 5 times a power of ten
  const pow = 10 ** Math.floor(Math.log10(max))
  const ceil = [1, 2, 5, 10].map((m) => m * pow).find((v) => v >= max)!
  const band = (W - left) / days.length
  const bar = Math.min(28, band * 0.6)
  const y = (v: number) => top + (H - top - bottom) * (1 - v / ceil)
  const base = y(0)
  const d = at === null ? null : days[at]

  return (
    <div className="kc-viz relative">
      <style>{VIZ_CSS}</style>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={tt(`Sales per day for the last ${days.length} days, website and counter`, `গত ${days.length} দিনের প্রতিদিনের বিক্রি, ওয়েবসাইট ও কাউন্টার`)} onMouseLeave={() => setAt(null)}>
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={left} x2={W} y1={y(ceil * t)} y2={y(ceil * t)} stroke="var(--grid)" strokeWidth={1} strokeDasharray={t ? "2 4" : undefined} />
            <text x={left - 8} y={y(ceil * t) + 4} textAnchor="end" fontSize={11} fill="var(--fg-muted)" style={{ fontVariantNumeric: "tabular-nums" }}>{short(ceil * t)}</text>
          </g>
        ))}
        {days.map((day, i) => {
          const x = left + band * i + (band - bar) / 2
          const hOnline = base - y(day.online)
          const hCounter = base - y(day.counter)
          const gap = hOnline > 0 && hCounter > 0 ? 2 : 0 // surface gap between the two segments
          return (
            <g key={day.date} className="col" tabIndex={0} role="img" aria-label={tt(`${dayLabel(day.date, true)}: website ${taka(day.online)}, counter ${taka(day.counter)}, ${day.orders} orders`, `${dayLabel(day.date, true)}: ওয়েবসাইট ${taka(day.online)}, কাউন্টার ${taka(day.counter)}, ${day.orders}টি অর্ডার`)}
              onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}>
              <rect className="hit" x={left + band * i} y={top} width={band} height={H - top - bottom} fill="transparent" />
              {hOnline > 0 && <path d={roundTop(x, base - hOnline, bar, hOnline, hCounter > 0 ? 0 : 4)} fill="var(--s-online)" />}
              {hCounter > 0 && <path d={roundTop(x, base - hOnline - gap - hCounter, bar, hCounter, 4)} fill="var(--s-counter)" />}
              {(i % 2 === days.length % 2 || i === days.length - 1) && i !== days.length - 2 && (
                <text x={left + band * i + band / 2} y={H - 6} textAnchor="middle" fontSize={11} fill="var(--fg-muted)">{i === days.length - 1 ? tt("Today", "আজ") : dayLabel(day.date)}</text>
              )}
            </g>
          )
        })}
      </svg>
      {d && at !== null && (
        <div className="pointer-events-none absolute top-0 z-10 w-44 rounded-md bg-ui-bg-base p-2.5 shadow-elevation-flyout" style={{ left: `clamp(0px, calc(${((left + band * at + band / 2) / W) * 100}% - 88px), calc(100% - 176px))` }}>
          <Text size="xsmall" weight="plus">{dayLabel(d.date, true)}</Text>
          {SERIES.map((s) => (
            <div key={s.key} className="mt-1 flex items-center gap-2 tabular-nums">
              <span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
              <Text size="xsmall" className="flex-1 text-ui-fg-subtle">{tt(s.label, s.bn)}</Text>
              <Text size="xsmall" weight="plus">{taka(d[s.key])}</Text>
            </div>
          ))}
          <div className="mt-1.5 flex justify-between border-t border-ui-border-base pt-1.5 tabular-nums">
            <Text size="xsmall" className="text-ui-fg-subtle">{tt(`${d.orders} order${d.orders === 1 ? "" : "s"}`, `${d.orders}টি অর্ডার`)}</Text>
            <Text size="xsmall" weight="plus">{taka(d.online + d.counter)}</Text>
          </div>
        </div>
      )}
      <div className="mt-2 flex gap-4">
        {SERIES.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} /><Text size="xsmall" className="text-ui-fg-subtle">{tt(s.label, s.bn)}</Text></span>
        ))}
      </div>
    </div>
  )
}
/** A bar whose data end (the top) is rounded and whose base is square. */
const roundTop = (x: number, y: number, w: number, h: number, r: number) => {
  const k = Math.min(r, h, w / 2)
  return `M${x},${y + h}V${y + k}Q${x},${y} ${x + k},${y}H${x + w - k}Q${x + w},${y} ${x + w},${y + k}V${y + h}Z`
}

/**
 * One figure. `to` makes the whole tile a link to the page where it is dealt with, shown by an arrow so the owner
 * can tell which tiles open something; `icon` says at a glance what the figure is about; `alert` / `bad` colour it.
 */
const Stat = ({ label, value, note, to, alert, bad, icon: Icon }: { label: string; value: string; note?: string; to?: string; alert?: boolean; bad?: boolean; icon?: React.ComponentType<{ className?: string }> }) => {
  const body = (
    <>
      <div className="flex items-start gap-2">
        {Icon && <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-ui-bg-subtle text-ui-fg-subtle"><Icon /></span>}
        <Text size="small" className="min-w-0 flex-1 self-center text-ui-fg-subtle">{label}</Text>
        {to && <ArrowRightMini aria-hidden className="mt-1 shrink-0 text-ui-fg-muted transition-transform group-hover:translate-x-0.5 group-hover:text-ui-fg-interactive" />}
      </div>
      <p className={`mt-1 text-[28px] font-semibold leading-none tracking-tight tabular-nums ${bad ? "text-ui-fg-error" : alert ? "text-ui-tag-orange-text" : "text-ui-fg-base"}`}>{value}</p>
      {note && <Text size="xsmall" className="mt-2 tabular-nums text-ui-fg-muted">{note}</Text>}
    </>
  )
  return to
    ? <Link to={to} className="group block rounded-lg bg-ui-bg-base p-5 shadow-elevation-card-rest outline-none transition-shadow hover:shadow-elevation-card-hover focus-visible:shadow-borders-focus">{body}</Link>
    : <Container className="p-5">{body}</Container>
}
/** A rate as a whole percent; "–" until there is anything to count. */
const rate = (n: number | null) => (n === null ? "–" : `${n}%`)
const month = (ym: string) => new Date(ym + "-01T00:00:00Z").toLocaleDateString("en-GB", { month: "short", year: "numeric", timeZone: "UTC" })
/** One list of products the owner should look at: a count that opens into the list when tapped. */
function Watch({ title, bn, count, tone, empty, rows, right, to }: { title: string; bn: string; count: number; tone: "red" | "orange" | "grey"; empty: string; rows: Shelf[]; right: (p: Shelf) => string; to: string }) {
  // closed until tapped: the owner sees the four counts at a glance and opens only the one that needs a look
  const [open, setOpen] = useState(false)
  const tt = useT()
  return (
    <Container className="divide-y p-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-3 rounded-lg px-5 py-4 text-left outline-none transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
        <span>
          <Text weight="plus"><T en={title} bn={bn} /></Text>
        </span>
        <span className="flex items-center gap-2">
          <span className={`text-[28px] font-semibold leading-none tabular-nums ${!count ? "text-ui-fg-muted" : tone === "red" ? "text-ui-fg-error" : tone === "orange" ? "text-ui-tag-orange-text" : "text-ui-fg-base"}`}>{count}</span>
          <span aria-hidden className={`text-ui-fg-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`}>▾</span>
        </span>
      </button>
      {open && (!rows.length ? <Text size="small" className="px-5 py-5 text-ui-fg-muted">{empty}</Text> : rows.map((p) => (
        <Link key={p.product_id} to={to} className="flex items-center gap-3 px-5 py-2 outline-none transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
          <Thumb src={p.thumbnail} />
          {/* the name gets the full width; the reason sits under it, so long names stay readable in a narrow card */}
          <div className="min-w-0 flex-1">
            <Text size="small" className="line-clamp-2" title={p.title}>{p.title}</Text>
            <Text size="xsmall" weight="plus" className="tabular-nums text-ui-fg-subtle">{right(p)}</Text>
          </div>
        </Link>
      )))}
      {/* the card shows the first few; the button opens the page with the whole list */}
      {open && count > 0 && (
        <div className="flex items-center justify-between gap-3 px-5 py-3">
          <Text size="xsmall" className="tabular-nums text-ui-fg-muted">{tt(`Showing ${rows.length} of ${count}`, `${count}টির মধ্যে ${rows.length}টি দেখানো হচ্ছে`)}</Text>
          <Button size="small" variant="secondary" asChild><Link to={to}>{tt(`See all ${count}`, `সব ${count}টি দেখুন`)} <ArrowRightMini /></Link></Button>
        </div>
      )}
    </Container>
  )
}
/** A titled row of big figures: three across, the few the owner reads every day. */
const Group = ({ title, bn, children }: { title: string; bn: string; children: React.ReactNode }) => (
  <section className="space-y-2">
    <Text weight="plus" className="px-1"><T en={title} bn={bn} /></Text>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
  </section>
)
type Row = { label: string; value: string; note?: string; to?: string; alert?: boolean }
/**
 * The smaller figures as one card of rows (label and note on the left, the figure on the right) instead of a tile each,
 * two columns wide. The label, figure and note are three <p>s in that order, which the e2e `tile()` helper relies on.
 */
const List = ({ title, bn, rows }: { title: string; bn: string; rows: Row[] }) => (
  <section className="space-y-2">
    <Text weight="plus" className="px-1"><T en={title} bn={bn} /></Text>
    <Container className="grid gap-px overflow-hidden bg-ui-border-base p-0 sm:grid-cols-2">
      {rows.map((r) => {
        const cls = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 bg-ui-bg-base px-5 py-3"
        const body = (
          <>
            <Text size="small">{r.label}</Text>
            <p className={`col-start-2 row-span-2 row-start-1 text-[18px] font-semibold tabular-nums ${r.alert ? "text-ui-tag-orange-text" : "text-ui-fg-base"}`}>{r.value}</p>
            {r.note && <Text size="xsmall" className="tabular-nums text-ui-fg-muted">{r.note}</Text>}
          </>
        )
        return r.to
          ? <Link key={r.label} to={r.to} className={`${cls} outline-none transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus`}>{body}</Link>
          : <div key={r.label} className={cls}>{body}</div>
      })}
      {rows.length % 2 === 1 && <div aria-hidden className="hidden bg-ui-bg-base sm:block" />}
    </Container>
  </section>
)
/** One thing waiting for staff: the count, what it is, and where to deal with it. */
const Todo = ({ count, label, to, alert }: { count: number; label: string; to: string; alert?: boolean }) => (
  <Link to={to} className="flex items-center justify-between gap-3 px-5 py-3 outline-none transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
    <Text size="small" className={count ? "" : "text-ui-fg-muted"}>{label}</Text>
    <Badge size="2xsmall" className="tabular-nums" color={!count ? "grey" : alert ? "red" : "orange"}>{count}</Badge>
  </Link>
)
const Thumb = ({ src }: { src: string | null }) =>
  src ? <img src={src} alt="" className="h-9 w-9 shrink-0 rounded-md border border-ui-border-base bg-white object-contain" /> : <div className="h-9 w-9 shrink-0 rounded-md bg-ui-bg-subtle" />

/** Profit for one period. A loss is written as a loss, in red, not as a minus sign to decode. */
const ProfitStat = ({ label, loss, p }: { label: string; loss: string; p: Profit }) => {
  const tt = useT()
  return (
  <Container className="p-5">
    <div className="flex items-center gap-2">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-ui-bg-subtle text-ui-fg-subtle"><CurrencyDollar /></span>
      <Text size="small" className="text-ui-fg-subtle">{p.profit < 0 ? loss : label}</Text>
    </div>
    <p className={`mt-1 text-[28px] font-semibold leading-none tracking-tight tabular-nums ${p.profit < 0 ? "text-ui-fg-error" : "text-ui-fg-base"}`}>{taka(Math.abs(p.profit))}</p>
    <Text size="xsmall" className="mt-2 tabular-nums text-ui-fg-muted">
      {p.units ? tt(`${taka(p.sales)} sales − ${taka(p.cost)} cost · ${p.margin}% margin`, `বিক্রি ${taka(p.sales)} − কেনা দাম ${taka(p.cost)} · লাভ ${p.margin}%`) : tt("No sales of products with a cost price", "কেনা দাম দেওয়া কোনো পণ্য বিক্রি হয়নি")}
    </Text>
  </Container>
  )
}

const VIEWS = [{ key: "chart", label: "Chart", bn: "চার্ট" }, { key: "table", label: "Table", bn: "টেবিল" }] as const


/* ====================================================================================================================
 * Bento layout for wide screens (1280px and up): the same figures as the list layout below, as a grid of tiles with
 * motion (a count-up, bars that grow) and one solid-colour tile for profit. Phones and narrow windows keep the list
 * layout. Every figure still comes from the same data and keeps the label / figure / note <p> order the e2e helper reads.
 * ==================================================================================================================== */
const GREEN = "#00873F", LIME = "#BDEB3B", INK = "#10201A"
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)"

function useMedia(query: string) {
  const [on, setOn] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const u = () => setOn(mq.matches)
    u()
    mq.addEventListener("change", u)
    return () => mq.removeEventListener("change", u)
  }, [query])
  return on
}
function useMounted() {
  const [on, setOn] = useState(false)
  useEffect(() => { const id = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(id) }, [])
  return on
}
/** Counts up from 0 to `target` once (and again when the figure changes), unless the person prefers less motion. */
function useCountUp(target: number, still: boolean, ms = 1100) {
  const [v, setV] = useState(still ? target : 0)
  const from = useRef(0)
  useEffect(() => {
    if (still) return setV(target)
    let raf = 0
    const t0 = performance.now(), start = from.current
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / ms)
      const val = start + (target - start) * (1 - Math.pow(1 - p, 4))
      setV(val)
      from.current = val
      if (p < 1) raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [target, still, ms])
  return v
}

const BTile = ({ className = "", solid, children }: { className?: string; solid?: boolean; children: React.ReactNode }) => (
  <section className={`relative flex min-w-0 flex-col overflow-hidden rounded-[22px] p-5 ${solid ? "" : "bg-ui-bg-base shadow-elevation-card-rest"} ${className}`} style={solid ? { background: GREEN, color: "#fff" } : undefined}>{children}</section>
)
const BHead = ({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) => (
  <header className="mb-3 flex items-center justify-between gap-3"><Text size="small" weight="plus" className="text-ui-fg-subtle">{children}</Text>{right}</header>
)
const Chip = ({ children, tone }: { children: React.ReactNode; tone: "up" | "down" | "flat" }) => (
  <span className="inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-semibold tabular-nums" style={tone === "up" ? { background: `${GREEN}22`, color: GREEN } : tone === "down" ? { background: "#D92D2026", color: "#D92D20" } : { background: "var(--bg-subtle)", color: "var(--fg-subtle)" }}>{children}</span>
)

/** The last 14 days as a strip of bars: the number grows to fit, today is the green one. */
function DayStrip({ days }: { days: Day[] }) {
  const tt = useT()
  const mounted = useMounted()
  const [at, setAt] = useState<number | null>(null)
  const totals = days.map((x) => x.online + x.counter)
  const max = Math.max(...totals, 1)
  const shown = at ?? days.length - 1
  return (
    <div className="mt-5 flex flex-1 flex-col">
      <div className="flex flex-1 items-end gap-[5px]" style={{ minHeight: 84 }} onMouseLeave={() => setAt(null)}>
        {totals.map((t, i) => (
          <button key={days[i].date} type="button" onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}
            aria-label={`${dayLabel(days[i].date, true)}: ${taka(t)}`}
            className="flex-1 rounded-[6px] outline-none focus-visible:shadow-borders-focus"
            style={{ height: mounted ? `${14 + (t / max) * 86}%` : "6%", background: i === days.length - 1 ? GREEN : LIME, opacity: at === null ? (i === days.length - 1 ? 1 : 0.55 + (t / max) * 0.45) : at === i ? 1 : 0.3, transition: `height 900ms ${EASE} ${i * 35}ms, opacity 200ms ease` }} />
        ))}
      </div>
      <div className="mt-2 flex items-center justify-between text-[12px] text-ui-fg-muted">
        <span>{dayLabel(days[0].date)}</span>
        <span className="tabular-nums text-ui-fg-base" aria-live="polite">{at === null ? tt("Last 14 days", "গত ১৪ দিন") : `${dayLabel(days[shown].date, true)} · ${taka(totals[shown])}`}</span>
        <span>{tt("Today", "আজ")}</span>
      </div>
    </div>
  )
}

/** A rate as a row of the order-rates tile: label, big figure, note, and a bar for how full it is. */
const RateRow = ({ label, value, note, to, alert, pct }: { label: string; value: string; note: string; to: string; alert?: boolean; pct: number | null }) => {
  const mounted = useMounted()
  return (
    <Link to={to} className="group block rounded-2xl px-3 py-3 outline-none transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
        <Text size="small">{label}</Text>
        <p className={`col-start-2 row-span-2 row-start-1 text-[26px] font-semibold leading-none tracking-tight tabular-nums ${alert ? "text-ui-tag-orange-text" : "text-ui-fg-base"}`}>{value}</p>
        <Text size="xsmall" className="tabular-nums text-ui-fg-muted">{note}</Text>
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-ui-bg-subtle" aria-hidden>
        <div className="h-full rounded-full" style={{ width: mounted ? `${pct ?? 0}%` : "0%", background: alert ? "#E8890C" : GREEN, transition: `width 1000ms ${EASE} 250ms` }} />
      </div>
    </Link>
  )
}
const MiniRow = ({ label, value, note, to, alert }: Row) => {
  const body = (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-3 py-2.5">
      <Text size="small">{label}</Text>
      <p className={`col-start-2 row-span-2 row-start-1 text-[17px] font-semibold tabular-nums ${alert ? "text-ui-tag-orange-text" : "text-ui-fg-base"}`}>{value}</p>
      {note && <Text size="xsmall" className="tabular-nums text-ui-fg-muted">{note}</Text>}
    </div>
  )
  return to ? <Link to={to} className="block rounded-2xl outline-none transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">{body}</Link> : body
}
const Count = ({ n, label, to, tone }: { n: number; label: string; to: string; tone: "red" | "orange" | "grey" }) => (
  <Link to={to} className="flex flex-col justify-between rounded-2xl bg-ui-bg-subtle p-4 outline-none transition-colors hover:bg-ui-bg-subtle-hover focus-visible:shadow-borders-focus">
    <Text size="small" className="text-ui-fg-subtle">{label}</Text>
    <p className={`mt-3 text-[34px] font-semibold leading-none tabular-nums ${!n ? "text-ui-fg-muted" : tone === "red" ? "text-ui-fg-error" : tone === "orange" ? "text-ui-tag-orange-text" : "text-ui-fg-base"}`}>{n}</p>
  </Link>
)

function BentoDashboard({ d, thisMonth }: { d: Data; thisMonth: string }) {
  const tt = useT()
  const reduced = useMedia("(prefers-reduced-motion: reduce)")
  const mounted = useMounted()
  const [view, setView] = useState<(typeof VIEWS)[number]["key"]>("chart")
  const sales = useCountUp(d.today.total, reduced)
  const diff = d.today.total - d.yesterday.total
  const average = d.month.orders ? d.month.total / d.month.orders : 0
  const share = d.month.total ? Math.round((d.month_counter.total / d.month.total) * 100) : 0
  const profit = d.profit.today
  const profitShown = useCountUp(Math.abs(profit.profit), reduced)
  const r = d.kpis.rates
  const online30 = d.month.total - d.month_counter.total
  const lowPct = (cur: number | null) => (cur === null ? 0 : cur)
  const todos: { count: number; label: string; to: string; alert?: boolean }[] = [
    { count: d.waiting.to_confirm, label: tt("Orders to confirm", "নিশ্চিত করার অর্ডার"), to: "/cod-queue" },
    { count: d.waiting.to_ship, label: tt("Orders to ship", "পাঠানোর অর্ডার"), to: "/cod-queue" },
    { count: d.waiting.in_transit, label: tt("Parcels with the courier", "কুরিয়ারে থাকা পার্সেল"), to: "/cod-queue" },
    { count: d.support.overdue, label: tt("Support tickets overdue", "দেরি হওয়া সাপোর্ট টিকিট"), to: "/support", alert: true },
    { count: d.support.open, label: tt("Support tickets open", "খোলা সাপোর্ট টিকিট"), to: "/support" },
    { count: d.reviews_pending, label: tt("Reviews to approve", "অনুমোদনের অপেক্ষায় রিভিউ"), to: "/reviews" },
    { count: d.stock.out, label: tt("Products out of stock", "স্টক শেষ পণ্য"), to: "/stock?filter=out", alert: true },
  ]
  return (
    <div className="grid grid-cols-4 gap-3">
      {/* ---- hero: sales today and the last 14 days ---- */}
      <BTile className="col-span-2">
        <div className="flex items-start justify-between gap-4">
          <div>
            <Text size="small" className="text-ui-fg-subtle">{tt("Sales today", "আজকের বিক্রি")}</Text>
            <p className="mt-1 text-[44px] font-semibold leading-none tracking-[-0.03em] tabular-nums">{taka(sales)}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Chip tone={diff > 0 ? "up" : diff < 0 ? "down" : "flat"}>{diff === 0 ? tt("same as yesterday", "গতকালের সমান") : `${diff > 0 ? "+" : "−"}${taka(Math.abs(diff))} ${tt("vs yesterday", "গতকালের তুলনায়")}`}</Chip>
              <Text size="xsmall" className="tabular-nums text-ui-fg-muted">{tt(`Website ${taka(d.today_split.online)} · counter ${taka(d.today_split.counter)} · ${d.today.orders} order${d.today.orders === 1 ? "" : "s"}`, `ওয়েবসাইট ${taka(d.today_split.online)} · কাউন্টার ${taka(d.today_split.counter)} · ${d.today.orders}টি অর্ডার`)}</Text>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-2">
            <Button size="small" asChild><Link to="/expenses?add=1"><PlusMini /><T en="Add expense" bn="খরচ যোগ করুন" /></Link></Button>
            <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); const m = new FormData(e.currentTarget).get("month"); window.open(`${import.meta.env.VITE_BACKEND_URL || ""}/admin/kc/report?month=${m}`, "_blank", "noopener") }}>
              <label htmlFor="report-month" className="sr-only"><T en="Month report" bn="মাসের হিসাব" /></label>
              <input id="report-month" name="month" type="month" defaultValue={thisMonth} max={thisMonth} required className="txt-compact-small h-8 w-[9.5rem] rounded-md bg-ui-bg-field px-2 text-ui-fg-base shadow-borders-base outline-none focus:shadow-borders-interactive-with-active" />
              <Button size="small" variant="secondary" type="submit"><T en="Excel" bn="এক্সেল" /></Button>
              <Button size="small" variant="transparent" type="button" onClick={() => window.open(`${import.meta.env.VITE_BACKEND_URL || ""}/admin/kc/report?month=${(document.getElementById("report-month") as HTMLInputElement).value}&format=csv`, "_blank", "noopener")}>CSV</Button>
            </form>
          </div>
        </div>
        <DayStrip days={d.days} />
      </BTile>

      {/* ---- profit: the one solid tile ---- */}
      <BTile solid>
        {d.profit.costed ? (
          <>
            <div className="flex items-center justify-between gap-3"><p className="text-[13px] font-semibold opacity-80">{profit.profit < 0 ? tt("Loss today", "আজকের লোকসান") : tt("Profit today", "আজকের লাভ")}</p><span className="rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums" style={{ background: "#ffffff26" }}>{profit.units ? `${profit.margin}%` : "–"}</span></div>
            <p className="mt-3 text-[44px] font-semibold leading-none tracking-[-0.03em] tabular-nums" style={{ color: profit.profit < 0 ? "#FFC9C4" : LIME }}>{taka(profitShown)}</p>
            <p className="mt-2 text-[12px] tabular-nums opacity-80">{profit.units ? tt(`${taka(profit.sales)} sales − ${taka(profit.cost)} cost`, `বিক্রি ${taka(profit.sales)} − কেনা দাম ${taka(profit.cost)}`) : tt("No sales of products with a cost price", "কেনা দাম দেওয়া কোনো পণ্য বিক্রি হয়নি")}</p>
            <dl className="mt-auto space-y-1.5 pt-5 text-[13px]">
              <div className="flex justify-between"><dt className="opacity-80">{tt("Last 30 days", "গত ৩০ দিন")}</dt><dd className="font-semibold tabular-nums">{taka(d.profit.month.profit)}</dd></div>
              <div className="flex justify-between"><dt className="opacity-80">{d.profit.net < 0 ? tt("Net loss", "খরচ বাদে লোকসান") : tt("Net profit", "খরচ বাদে লাভ")}</dt><dd className="font-semibold tabular-nums" style={{ color: d.profit.net < 0 ? "#FFC9C4" : undefined }}>{taka(Math.abs(d.profit.net))}</dd></div>
            </dl>
            <Link to="/expenses" className="mt-4 rounded-2xl py-2.5 text-center text-[13px] font-semibold outline-none transition-transform active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-white" style={{ background: INK, color: LIME }}><T en="Expenses" bn="খরচ" /></Link>
          </>
        ) : (
          <>
            <p className="text-[13px] font-semibold opacity-80">{tt("Profit today", "আজকের লাভ")}</p>
            <p className="mt-3 text-[44px] font-semibold leading-none" style={{ color: LIME }}>–</p>
            <p className="mt-2 text-[12px] opacity-80">{tt("Enter cost prices to see profit", "লাভ দেখতে কেনা দাম দিন")}</p>
            <Link to="/stock" className="mt-auto rounded-2xl py-2.5 text-center text-[13px] font-semibold" style={{ background: INK, color: LIME }}><T en="Add cost prices" bn="কেনা দাম দিন" /></Link>
          </>
        )}
      </BTile>

      {/* ---- cash in the shop, and the money that is owed ---- */}
      <BTile>
        <Link to="/counter" className="group block rounded-xl outline-none focus-visible:shadow-borders-focus">
          <div className="flex items-center justify-between"><Text size="small" className="text-ui-fg-subtle">{tt("Cash in the shop now", "এখন দোকানে নগদ টাকা")}</Text><ArrowRightMini aria-hidden className="text-ui-fg-muted transition-transform group-hover:translate-x-0.5" /></div>
          <p className="mt-1 text-[34px] font-semibold leading-none tracking-tight tabular-nums">{taka(d.money.drawer)}</p>
          <Text size="xsmall" className="mt-2 text-ui-fg-muted">{tt("Count it with Close the day", "“দিন শেষ” দিয়ে গুনে নিন")}</Text>
        </Link>
        <div className="mt-4 -mx-2 divide-y divide-ui-border-base border-t border-ui-border-base">
          <MiniRow label={tt("COD money not received yet", "ক্যাশ অন ডেলিভারির টাকা আসা বাকি")} value={taka(d.money.cod_due.total)} to="/cod-queue" note={tt(`${d.money.cod_due.orders} not paid yet`, `${d.money.cod_due.orders}টির টাকা আসেনি`)} />
          <MiniRow label={tt("You owe suppliers", "সাপ্লায়ারের বাকি")} value={taka(d.money.supplier_due)} to="/purchases" alert={d.money.supplier_due > 0} />
          <MiniRow label={tt("Customers owe you", "ক্রেতাদের কাছে বাকি")} value={taka(d.money.customer_due?.total || 0)} to="/counter" alert={(d.money.customer_due?.total || 0) > 0} />
        </div>
      </BTile>

      {/* ---- sales per day (the chart with its table view) ---- */}
      <BTile className="col-span-2 row-span-2">
        <BHead right={<Pills label={tt("View", "দেখার ধরন")} tabs={VIEWS.map((v) => ({ key: v.key, label: tt(v.label, v.bn) }))} value={view} onChange={setView} />}>{tt("Sales per day", "প্রতিদিনের বিক্রি")}</BHead>
        {view === "chart" ? (
          <div className="flex flex-1 flex-col justify-center"><SalesChart days={d.days} /></div>
        ) : (
          <div className="max-h-[300px] overflow-y-auto">
            <table className="w-full tabular-nums">
              <thead><tr className="txt-compact-xsmall-plus text-ui-fg-muted">{[tt("Day", "দিন"), tt("Website", "ওয়েবসাইট"), tt("Counter", "কাউন্টার"), tt("Total", "মোট"), tt("Orders", "অর্ডার")].map((h, i) => <th key={h} scope="col" className={`py-2 font-medium ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
              <tbody>{[...d.days].reverse().map((day) => (
                <tr key={day.date} className="txt-compact-small border-t border-ui-border-base"><th scope="row" className="py-2 text-left font-normal">{dayLabel(day.date, true)}</th><td className="py-2 text-right">{taka(day.online)}</td><td className="py-2 text-right">{taka(day.counter)}</td><td className="py-2 text-right font-medium">{taka(day.online + day.counter)}</td><td className="py-2 text-right">{day.orders}</td></tr>
              ))}</tbody>
            </table>
          </div>
        )}
        <Text size="xsmall" className="mt-3 max-w-[70ch] text-ui-fg-muted">{tt("Value of orders placed each day, cancelled orders left out. Cash-on-delivery orders count on the day they are ordered.", "প্রতিদিন যত টাকার অর্ডার এসেছে, বাতিল অর্ডার বাদে। ক্যাশ অন ডেলিভারি অর্ডার যেদিন অর্ডার হয় সেদিনের হিসাবে।")}</Text>
      </BTile>

      {/* ---- how the order desk and the couriers are doing ---- */}
      <BTile className="col-span-2 row-span-2">
        <BHead>{tt("Website orders, last 30 days", "ওয়েবসাইটের অর্ডার, গত ৩০ দিন")}</BHead>
        <div className="-mx-2 space-y-1">
          <RateRow label={tt("Confirmation rate", "নিশ্চিত হওয়ার হার")} value={rate(r.confirmation_rate)} to="/cod-queue" pct={lowPct(r.confirmation_rate)}
            note={tt(`${r.confirmed} confirmed of ${r.confirmed + r.refused} answered on the call`, `কলে উত্তর পাওয়া ${r.confirmed + r.refused}টির মধ্যে ${r.confirmed}টি নিশ্চিত`)} />
          <RateRow label={tt("Delivery success rate", "ডেলিভারি সফলতার হার")} value={rate(r.delivery_rate)} to="/cod-queue?tab=in_transit" pct={lowPct(r.delivery_rate)} alert={(r.delivery_rate ?? 100) < 80}
            note={tt(`${r.delivered} delivered · ${r.returned} brought back by the courier`, `${r.delivered}টি ডেলিভারি · ${r.returned}টি কুরিয়ার ফেরত এনেছে`)} />
          <RateRow label={tt("Cancellation rate", "বাতিলের হার")} value={rate(r.cancellation_rate)} to="/cod-queue?tab=cancelled" pct={lowPct(r.cancellation_rate)} alert={(r.cancellation_rate ?? 0) > 20}
            note={tt(`${r.cancelled} of ${r.placed} orders: refused, cancelled or brought back`, `${r.placed}টির মধ্যে ${r.cancelled}টি: নেয়নি, বাতিল বা ফেরত`)} />
        </div>
        <div className="mt-auto pt-4">
          <Text size="small" className="text-ui-fg-subtle">{tt("Where sales come from, last 30 days", "বিক্রি কোথা থেকে, গত ৩০ দিন")}</Text>
          <div className="mt-2 flex h-8 gap-1" aria-hidden>
            <span className="rounded-[8px]" style={{ flexBasis: mounted ? `${100 - share}%` : "50%", background: GREEN, transition: `flex-basis 1000ms ${EASE} 300ms` }} />
            <span className="rounded-[8px]" style={{ flexBasis: mounted ? `${share}%` : "50%", background: "#2a78d6", transition: `flex-basis 1000ms ${EASE} 360ms` }} />
          </div>
          <div className="mt-2 flex justify-between text-[12px] tabular-nums">
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: GREEN }} />{tt("Website", "ওয়েবসাইট")} {taka(online30)} · {100 - share}%</span>
            <span className="flex items-center gap-1.5"><span className="size-2 rounded-full" style={{ background: "#2a78d6" }} />{tt("Counter", "কাউন্টার")} {taka(d.month_counter.total)} · {share}%</span>
          </div>
        </div>
      </BTile>

      {/* ---- waiting for you ---- */}
      <BTile>
        <BHead>{tt("Waiting for you", "আপনার অপেক্ষায়")}</BHead>
        <div className="-mx-2">{todos.map((t) => (
          <Link key={t.label} to={t.to} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 outline-none transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
            <Text size="small" className={t.count ? "" : "text-ui-fg-muted"}>{t.label}</Text>
            <Badge size="2xsmall" className="tabular-nums" color={!t.count ? "grey" : t.alert ? "red" : "orange"}>{t.count}</Badge>
          </Link>
        ))}</div>
      </BTile>

      {/* ---- look at these first ---- */}
      <BTile className="col-span-2">
        <BHead>{tt("Look at these first", "আগে এগুলো দেখুন")}</BHead>
        <div className="grid flex-1 grid-cols-4 gap-2">
          <Count n={d.attention.expired_count} label={tt("Expired", "মেয়াদ শেষ")} to="/stock" tone="red" />
          <Count n={d.attention.expiring_count} label={tt("Expiring in 90 days", "মেয়াদ শেষ হচ্ছে")} to="/stock" tone="orange" />
          <Count n={d.attention.out_count} label={tt("Out of stock", "স্টক শেষ")} to="/stock?filter=out" tone="red" />
          <Count n={d.attention.not_selling_count} label={tt("Not selling", "বিক্রি হচ্ছে না")} to="/stock" tone="grey" />
        </div>
      </BTile>

      {/* ---- last 30 days, the rest of the money, and tax ---- */}
      <BTile>
        <BHead>{tt("Last 30 days", "গত ৩০ দিন")}</BHead>
        <div className="-mx-2 divide-y divide-ui-border-base">
          <MiniRow label={tt("Sales", "বিক্রি")} value={taka(d.month.total)} note={tt(`${d.month.orders} orders · average ${taka(average)}`, `${d.month.orders}টি অর্ডার · গড় ${taka(average)}`)} />
          <MiniRow label={tt("Expenses this month", "এই মাসের খরচ")} value={taka(d.money.expenses_month)} to="/expenses" />
          <MiniRow label={tt("Stock value", "স্টকে যত টাকার মাল")} value={taka(d.money.stock_value)} to="/stock" note={tt(`${d.money.stock_units} pieces at cost`, `${d.money.stock_units} পিস, কেনা দামে`)} />
          <MiniRow label={tt("Refunds today", "আজ ফেরত দেওয়া টাকা")} value={taka(d.today_split.refunds)} />
        </div>
      </BTile>
      {d.tax.settings.on && (
        <BTile>
          <BHead>{`${d.tax.settings.name} ${d.tax.settings.rate}%`}</BHead>
          <div className="-mx-2 divide-y divide-ui-border-base">
            <MiniRow label={tt(`${d.tax.settings.name} to pay, this month so far`, `এই মাসে এ পর্যন্ত ${d.tax.settings.name} দিতে হবে`)} value={taka(d.tax.this_month.to_pay)} to="/tax" alert={d.tax.this_month.to_pay > 0} />
            <MiniRow label={tt(`${d.tax.settings.name} for last month`, `গত মাসের ${d.tax.settings.name}`)} value={taka(d.tax.last_month.to_pay)} to="/tax" />
          </div>
        </BTile>
      )}
      {d.setup.without_cost > 0 && (
        <BTile className="col-span-4 !flex-row flex-wrap items-center justify-between gap-3 !py-4">
          <Text size="small"><span className="txt-compact-small-plus tabular-nums">{tt(`${d.setup.without_cost} of ${d.setup.products} products`, `${d.setup.products}টির মধ্যে ${d.setup.without_cost}টি পণ্যের`)}</span> <T en="have no cost price yet, so their sales are left out of profit." bn="কেনা দাম নেই, তাই এদের বিক্রি লাভের হিসাবে ধরা হয়নি।" /></Text>
          <Link to="/stock" className="txt-compact-small-plus text-ui-fg-interactive hover:text-ui-fg-interactive-hover"><T en="Add cost prices" bn="কেনা দাম দিন" /></Link>
        </BTile>
      )}

      {/* ---- products ---- */}
      <BTile className="col-span-2">
        <BHead>{tt("Best sellers, last 30 days", "বেশি বিক্রি হওয়া পণ্য, গত ৩০ দিন")}</BHead>
        {!d.top_products.length && <Text size="small" className="py-4 text-ui-fg-muted"><T en="No sales in the last 30 days yet." bn="গত 30 দিনে এখনো কোনো বিক্রি নেই।" /></Text>}
        <div className="-mx-2">{d.top_products.map((p) => (
          <div key={p.title} className="flex items-center gap-3 rounded-xl px-3 py-2">
            <Thumb src={p.thumbnail} />
            <Text size="small" className="line-clamp-2 min-w-0 flex-1" title={p.title}>{p.title}</Text>
            <Text size="small" weight="plus" className="tabular-nums">{tt(`${p.units} sold`, `${p.units}টি বিক্রি`)}</Text>
            <Text size="small" className="w-20 text-right tabular-nums text-ui-fg-muted">{taka(p.value)}</Text>
          </div>
        ))}</div>
      </BTile>
      <BTile className="col-span-2">
        <BHead>{tt("Running low", "কমে গেছে")}</BHead>
        {!d.stock.counted ? (
          <Text size="small" className="py-4 text-ui-fg-muted"><T en="No product has a stock count yet, so nothing can run low. Count products on the" bn="এখনো কোনো পণ্য গোনা হয়নি, তাই কোনটা কমেছে বলা যাচ্ছে না। পণ্য গুনে তুলুন" /> <Link to="/stock" className="text-ui-fg-interactive"><T en="Stock" bn="স্টক" /></Link> <T en="page." bn="পাতায়।" /></Text>
        ) : !d.stock.low.length ? (
          <Text size="small" className="py-4 text-ui-fg-muted"><T en="Nothing is running low." bn="কোনো পণ্য কমে যায়নি।" /></Text>
        ) : <div className="-mx-2">{d.stock.low.map((p) => (
          <Link key={p.product_id} to={`/products/${p.product_id}`} className="flex items-center gap-3 rounded-xl px-3 py-2 outline-none transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
            <Thumb src={p.thumbnail} />
            <Text size="small" className="line-clamp-2 min-w-0 flex-1" title={p.title}>{p.title}</Text>
            <Badge size="2xsmall" color="orange" className="tabular-nums">{tt(`${p.available} left`, `${p.available}টি আছে`)}</Badge>
          </Link>
        ))}</div>}
      </BTile>
      {d.profit.costed && (
        <BTile className="col-span-4">
          <BHead>{tt("Profit by product, last 30 days", "কোন পণ্যে কত লাভ, গত ৩০ দিন")}</BHead>
          <Text size="xsmall" className="mb-2 max-w-[90ch] tabular-nums text-ui-fg-muted">
            {tt("Profit is the selling price minus the cost price. Rent, salaries and other running costs come off in “Net profit”.", "লাভ মানে বিক্রি দাম থেকে কেনা দাম বাদ। ভাড়া, বেতন ও অন্য খরচ “খরচ বাদে লাভ”-এ বাদ যায়।")}
            {d.profit.month.unknown_units ? <> {tt(`${d.profit.month.unknown_units} units (${taka(d.profit.month.unknown_sales)}) were sold with no cost price and are left out.`, `${d.profit.month.unknown_units}টি (${taka(d.profit.month.unknown_sales)}) কেনা দাম ছাড়া বিক্রি হয়েছে, এগুলো ধরা হয়নি।`)}</> : null}
          </Text>
          {!d.profit.best.length && <Text size="small" className="py-3 text-ui-fg-muted"><T en="No product with a cost price has been sold in the last 30 days." bn="গত 30 দিনে কেনা দাম দেওয়া কোনো পণ্য বিক্রি হয়নি।" /></Text>}
          <div className="-mx-2 grid grid-cols-2 gap-x-4">{[...d.profit.best.filter((x) => x.profit >= 0), ...d.profit.losing].map((x) => (
            <div key={x.title} className="flex items-center gap-3 rounded-xl px-3 py-2">
              <Thumb src={x.thumbnail} />
              <Text size="small" className="line-clamp-2 min-w-0 flex-1" title={x.title}>{x.title}</Text>
              <Text size="xsmall" className="w-36 text-right tabular-nums text-ui-fg-muted">{tt(`${x.units} sold`, `${x.units}টি বিক্রি`)} · {taka(x.sales)} − {taka(x.cost)}</Text>
              {x.profit < 0 ? <Badge size="2xsmall" color="red" className="tabular-nums">{tt("Loss", "লোকসান")} {taka(-x.profit)}</Badge> : <Text size="small" weight="plus" className="w-20 text-right tabular-nums">{taka(x.profit)}</Text>}
            </div>
          ))}</div>
        </BTile>
      )}
    </div>
  )
}

/** The phone's Today page: sales and the 14-day strip first, profit and cash side by side, what needs doing as a swipe row, then short lists. */
function PhoneDashboard({ d, thisMonth }: { d: Data; thisMonth: string }) {
  const tt = useT()
  const reduced = useMedia("(prefers-reduced-motion: reduce)")
  const sales = useCountUp(d.today.total, reduced)
  const diff = d.today.total - d.yesterday.total
  const profit = d.profit.today
  const r = d.kpis.rates
  const average = d.month.orders ? d.month.total / d.month.orders : 0
  const needs = [
    { n: d.waiting.to_confirm, label: tt("To confirm", "নিশ্চিত করুন"), to: "/cod-queue", bad: false },
    { n: d.waiting.to_ship, label: tt("To ship", "পাঠান"), to: "/cod-queue", bad: false },
    { n: d.support.overdue, label: tt("Support overdue", "সাপোর্ট দেরি"), to: "/support", bad: true },
    { n: d.stock.out, label: tt("Out of stock", "স্টক শেষ"), to: "/stock?filter=out", bad: true },
    { n: d.attention.expired_count, label: tt("Expired", "মেয়াদ শেষ"), to: "/stock", bad: true },
    { n: d.attention.expiring_count, label: tt("Expiring soon", "মেয়াদ শেষ হচ্ছে"), to: "/stock", bad: false },
    { n: d.reviews_pending, label: tt("Reviews to approve", "রিভিউ অনুমোদন"), to: "/reviews", bad: false },
  ].filter((x) => x.n > 0)
  const rates: [string, number | null, string, boolean][] = [
    [tt("Confirmed", "নিশ্চিত"), r.confirmation_rate, "/cod-queue", false],
    [tt("Delivered", "ডেলিভারি"), r.delivery_rate, "/cod-queue?tab=in_transit", (r.delivery_rate ?? 100) < 80],
    [tt("Cancelled", "বাতিল"), r.cancellation_rate, "/cod-queue?tab=cancelled", (r.cancellation_rate ?? 0) > 20],
  ]
  return (
    <div className="flex flex-col gap-3">
      <BTile className="!p-4">
        <Text size="small" className="text-ui-fg-subtle"><T en="Sales today" bn="আজকের বিক্রি" /></Text>
        <p className="mt-1 text-[40px] font-semibold leading-none tracking-[-0.03em] tabular-nums">{taka(sales)}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Chip tone={diff > 0 ? "up" : diff < 0 ? "down" : "flat"}>{diff === 0 ? tt("same as yesterday", "গতকালের সমান") : `${diff > 0 ? "+" : "−"}${taka(Math.abs(diff))} ${tt("vs yesterday", "গতকালের চেয়ে")}`}</Chip>
          <Text size="xsmall" className="tabular-nums text-ui-fg-muted">{tt(`Website ${taka(d.today_split.online)} · counter ${taka(d.today_split.counter)} · ${d.today.orders} order${d.today.orders === 1 ? "" : "s"}`, `ওয়েবসাইট ${taka(d.today_split.online)} · কাউন্টার ${taka(d.today_split.counter)} · ${d.today.orders}টি অর্ডার`)}</Text>
        </div>
        <DayStrip days={d.days} />
      </BTile>

      <div className="grid grid-cols-2 gap-3">
        <BTile solid className="!p-4">
          <p className="text-[13px] font-semibold opacity-80">{d.profit.costed && profit.profit < 0 ? tt("Loss today", "আজকের লোকসান") : tt("Profit today", "আজকের লাভ")}</p>
          {d.profit.costed ? (
            <>
              <p className="mt-2 text-[30px] font-semibold leading-none tracking-tight tabular-nums" style={{ color: profit.profit < 0 ? "#FFC9C4" : LIME }}>{taka(Math.abs(profit.profit))}</p>
              <p className="mt-2 text-[12px] tabular-nums opacity-80">{d.profit.net < 0 ? tt(`Net loss, 30 days ${taka(-d.profit.net)}`, `খরচ বাদে লোকসান (৩০ দিন) ${taka(-d.profit.net)}`) : tt(`Net, 30 days ${taka(d.profit.net)}`, `খরচ বাদে (৩০ দিন) ${taka(d.profit.net)}`)}</p>
            </>
          ) : (
            <>
              <p className="mt-2 text-[30px] font-semibold leading-none" style={{ color: LIME }}>–</p>
              <Link to="/stock" className="mt-2 text-[12px] font-semibold underline"><T en="Add cost prices" bn="কেনা দাম দিন" /></Link>
            </>
          )}
        </BTile>
        <BTile className="!p-4">
          <Link to="/counter" className="block rounded-xl outline-none focus-visible:shadow-borders-focus">
            <Text size="small" className="text-ui-fg-subtle"><T en="Cash in the shop" bn="দোকানে নগদ" /></Text>
            <p className="mt-2 text-[30px] font-semibold leading-none tracking-tight tabular-nums">{taka(d.money.drawer)}</p>
            <Text size="xsmall" className="mt-2 text-ui-fg-muted"><T en="Count it at Close the day" bn="“দিন শেষ” এ গুনুন" /></Text>
          </Link>
        </BTile>
      </div>

      <Button className="h-12 w-full" asChild><Link to="/expenses?add=1"><PlusMini /><T en="Add expense" bn="খরচ যোগ করুন" /></Link></Button>

      <section aria-label={tt("Needs you", "আপনার অপেক্ষায়")}>
        <Text size="small" weight="plus" className="mb-2 px-1 text-ui-fg-subtle"><T en="Needs you" bn="আপনার অপেক্ষায়" /></Text>
        {needs.length ? (
          <div className="-mx-3 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none]">
            {needs.map((x) => (
              <Link key={x.label} to={x.to} className="flex h-14 shrink-0 items-center gap-2.5 rounded-2xl bg-ui-bg-base px-4 shadow-elevation-card-rest outline-none focus-visible:shadow-borders-focus">
                <span className={`text-[24px] font-semibold tabular-nums ${x.bad ? "text-ui-fg-error" : "text-ui-tag-orange-text"}`}>{x.n}</span>
                <Text size="small">{x.label}</Text>
              </Link>
            ))}
          </div>
        ) : <BTile className="!p-4"><Text size="small" className="text-ui-fg-muted"><T en="Nothing is waiting. All clear." bn="কিছু বাকি নেই।" /></Text></BTile>}
      </section>

      <BTile className="!p-4">
        <BHead>{tt("Website orders, 30 days", "ওয়েবসাইটের অর্ডার, ৩০ দিন")}</BHead>
        <div className="grid grid-cols-3 gap-2">
          {rates.map(([label, v, to, alert]) => (
            <Link key={label} to={to} className="rounded-2xl bg-ui-bg-subtle p-3 outline-none focus-visible:shadow-borders-focus">
              <p className={`text-[24px] font-semibold leading-none tabular-nums ${alert ? "text-ui-tag-orange-text" : "text-ui-fg-base"}`}>{rate(v)}</p>
              <Text size="xsmall" className="mt-1.5 text-ui-fg-subtle">{label}</Text>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ui-bg-base" aria-hidden><div className="h-full rounded-full" style={{ width: `${v ?? 0}%`, background: alert ? "#E8890C" : GREEN }} /></div>
            </Link>
          ))}
        </div>
      </BTile>

      <BTile className="!px-2 !py-3">
        <BHead><span className="px-2">{tt("Money", "টাকা-পয়সা")}</span></BHead>
        <div className="divide-y divide-ui-border-base [&>a]:!rounded-none">
          <MiniRow label={tt("COD money not received yet", "ক্যাশ অন ডেলিভারির টাকা আসা বাকি")} value={taka(d.money.cod_due.total)} to="/cod-queue" note={tt(`${d.money.cod_due.orders} orders not paid yet`, `${d.money.cod_due.orders}টি অর্ডারের টাকা বাকি`)} />
          <MiniRow label={tt("You owe suppliers", "সাপ্লায়ারের বাকি")} value={taka(d.money.supplier_due)} to="/purchases" alert={d.money.supplier_due > 0} />
          <MiniRow label={tt("Customers owe you", "ক্রেতাদের কাছে বাকি")} value={taka(d.money.customer_due?.total || 0)} to="/counter" alert={(d.money.customer_due?.total || 0) > 0} />
          <MiniRow label={tt("Refunds today", "আজ ফেরত দেওয়া টাকা")} value={taka(d.today_split.refunds)} />
          <MiniRow label={tt("Expenses this month", "এই মাসের খরচ")} value={taka(d.money.expenses_month)} to="/expenses" />
          <MiniRow label={tt("Stock value", "স্টকে যত টাকার মাল")} value={taka(d.money.stock_value)} to="/stock" note={tt(`${d.money.stock_units} pieces at cost`, `${d.money.stock_units}টি কেনা দামে`)} />
        </div>
      </BTile>

      <BTile className="!px-2 !py-3">
        <BHead><span className="px-2">{tt("Last 30 days", "গত ৩০ দিন")}</span></BHead>
        <div className="divide-y divide-ui-border-base [&>a]:!rounded-none">
          <MiniRow label={tt("Sales", "বিক্রি")} value={taka(d.month.total)} note={tt(`${d.month.orders} orders · average ${taka(average)}`, `${d.month.orders}টি অর্ডার · গড় ${taka(average)}`)} />
          {d.profit.costed && <MiniRow label={tt("Profit", "লাভ")} value={taka(d.profit.month.profit)} />}
          {d.profit.costed && <MiniRow label={d.profit.net < 0 ? tt("Net loss", "খরচ বাদে লোকসান") : tt("Net profit", "খরচ বাদে লাভ")} value={taka(Math.abs(d.profit.net))} to="/expenses" alert={d.profit.net < 0} />}
        </div>
        {d.setup.without_cost > 0 && (
          <Link to="/stock" className="mx-2 mt-2 block rounded-xl bg-ui-bg-subtle px-3 py-2.5">
            <Text size="xsmall" className="tabular-nums text-ui-fg-subtle">{tt(`${d.setup.without_cost} of ${d.setup.products} products have no cost price, so their sales are left out of profit.`, `${d.setup.products}টির মধ্যে ${d.setup.without_cost}টি পণ্যের কেনা দাম নেই, তাই লাভে ধরা হয়নি।`)} <span className="text-ui-fg-interactive"><T en="Add cost prices" bn="কেনা দাম দিন" /></span></Text>
          </Link>
        )}
      </BTile>

      {d.tax.settings.on && (
        <BTile className="!px-2 !py-3">
          <BHead><span className="px-2">{`${d.tax.settings.name} ${d.tax.settings.rate}%`}</span></BHead>
          <div className="divide-y divide-ui-border-base [&>a]:!rounded-none">
            <MiniRow label={tt("To pay, this month so far", "এই মাসে এ পর্যন্ত দিতে হবে")} value={taka(d.tax.this_month.to_pay)} to="/tax" />
            <MiniRow label={tt("For last month", "গত মাসের")} value={taka(d.tax.last_month.to_pay)} to="/tax" />
          </div>
        </BTile>
      )}

      <BTile className="!px-2 !py-3">
        <BHead><span className="px-2">{tt("Best sellers, 30 days", "বেশি বিক্রি, ৩০ দিন")}</span></BHead>
        {!d.top_products.length && <Text size="small" className="px-2 py-2 text-ui-fg-muted"><T en="No sales in the last 30 days yet." bn="গত ৩০ দিনে এখনো কোনো বিক্রি নেই।" /></Text>}
        {d.top_products.slice(0, 5).map((p) => (
          <div key={p.title} className="flex items-center gap-3 px-2 py-2">
            <Thumb src={p.thumbnail} />
            <Text size="small" className="line-clamp-2 min-w-0 flex-1">{p.title}</Text>
            <div className="text-right tabular-nums"><Text size="small" weight="plus">{taka(p.value)}</Text><Text size="xsmall" className="text-ui-fg-muted">{tt(`${p.units} sold`, `${p.units}টি বিক্রি`)}</Text></div>
          </div>
        ))}
      </BTile>

      {!!d.stock.low.length && (
        <BTile className="!px-2 !py-3">
          <BHead><span className="px-2">{tt("Running low", "কমে গেছে")}</span></BHead>
          {d.stock.low.map((p) => (
            <Link key={p.product_id} to={`/products/${p.product_id}`} className="flex items-center gap-3 rounded-xl px-2 py-2">
              <Thumb src={p.thumbnail} />
              <Text size="small" className="line-clamp-2 min-w-0 flex-1">{p.title}</Text>
              <Badge size="2xsmall" color="orange" className="tabular-nums">{tt(`${p.available} left`, `${p.available}টি আছে`)}</Badge>
            </Link>
          ))}
        </BTile>
      )}

      <details className="rounded-[22px] bg-ui-bg-base p-4 shadow-elevation-card-rest">
        <summary className="txt-compact-small-plus cursor-pointer list-none text-ui-fg-subtle"><T en="Month report (Excel or CSV)" bn="মাসের হিসাব (এক্সেল বা সিএসভি)" /></summary>
        <form className="mt-3 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); const m = new FormData(e.currentTarget).get("month"); window.open(`${import.meta.env.VITE_BACKEND_URL || ""}/admin/kc/report?month=${m}`, "_blank", "noopener") }}>
          <label htmlFor="report-month" className="sr-only"><T en="Month report" bn="মাসের হিসাব" /></label>
          <input id="report-month" name="month" type="month" defaultValue={thisMonth} max={thisMonth} required className="txt-compact-small h-11 min-w-0 flex-1 rounded-md bg-ui-bg-field px-3 text-ui-fg-base shadow-borders-base outline-none" />
          <Button variant="secondary" type="submit"><T en="Excel" bn="এক্সেল" /></Button>
          <Button variant="transparent" type="button" onClick={() => window.open(`${import.meta.env.VITE_BACKEND_URL || ""}/admin/kc/report?month=${(document.getElementById("report-month") as HTMLInputElement).value}&format=csv`, "_blank", "noopener")}>CSV</Button>
        </form>
      </details>
    </div>
  )
}

const DashboardPage = () => {
  const tt = useT()
  const [view, setView] = useState<(typeof VIEWS)[number]["key"]>("chart")
  const wide = useMedia("(min-width: 1280px)") // the bento layout; narrower windows and phones keep the list layout
  const phone = useMedia("(max-width: 767px)") // the phone layout (PhoneDashboard)
  const { data: d, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-dashboard"], queryFn: () => sdk.client.fetch<Data>("/admin/kc/dashboard"), refetchInterval: 60_000 })

  if (isError) return <Container className="p-0"><LoadError what={tt("the dashboard", "ড্যাশবোর্ড")} onRetry={() => refetch()} /></Container>
  if (isLoading || !d) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label={tt("Loading dashboard", "ড্যাশবোর্ড লোড হচ্ছে")}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-28 rounded-lg" />)}</div>
        <Skeleton className="h-72 rounded-lg" />
      </div>
    )
  }

  const diff = d.today.total - d.yesterday.total
  const thisMonth = new Date(Date.now() + 6 * 3600_000).toISOString().slice(0, 7)
  if (wide) return <BentoDashboard d={d} thisMonth={thisMonth} />
  if (phone) return <PhoneDashboard d={d} thisMonth={thisMonth} />
  const average = d.month.orders ? d.month.total / d.month.orders : 0
  const share = d.month.total ? Math.round((d.month_counter.total / d.month.total) * 100) : 0
  return (
    <div className="flex flex-col gap-3">
      {/* the month's books as a spreadsheet, for the owner or the accountant */}
      <form className="flex flex-wrap items-center justify-end gap-2" onSubmit={(e) => { e.preventDefault(); const m = new FormData(e.currentTarget).get("month"); window.open(`${import.meta.env.VITE_BACKEND_URL || ""}/admin/kc/report?month=${m}`, "_blank", "noopener") }}>
        <label htmlFor="report-month" className="txt-compact-small text-ui-fg-subtle"><T en="Month report" bn="মাসের হিসাব" /></label>
        <input id="report-month" name="month" type="month" defaultValue={thisMonth} max={thisMonth} required className="txt-compact-small h-8 rounded-md bg-ui-bg-field px-2 text-ui-fg-base shadow-borders-base outline-none focus:shadow-borders-interactive-with-active" />
        <Button size="small" variant="secondary" type="submit"><T en="Download Excel" bn="এক্সেল ডাউনলোড" /></Button>
        {/* the same figures as one plain CSV, for people who want raw rows */}
        <Button size="small" variant="transparent" type="button" onClick={() => window.open(`${import.meta.env.VITE_BACKEND_URL || ""}/admin/kc/report?month=${(document.getElementById("report-month") as HTMLInputElement).value}&format=csv`, "_blank", "noopener")}>CSV</Button>
        {/* a running cost can be written down from here without hunting for the Expenses page */}
        <Button size="small" asChild><Link to="/expenses?add=1"><PlusMini /><T en="Add expense" bn="খরচ যোগ করুন" /></Link></Button>
      </form>
      {/* ---------- today ---------- */}
      <Group title="Today" bn="আজ">
        <Stat icon={ShoppingBag} label={tt("Sales today", "আজকের বিক্রি")} value={taka(d.today.total)} note={tt(`Website ${taka(d.today_split.online)} · counter ${taka(d.today_split.counter)} · ${d.today.orders} order${d.today.orders === 1 ? "" : "s"}`, `ওয়েবসাইট ${taka(d.today_split.online)} · কাউন্টার ${taka(d.today_split.counter)} · ${d.today.orders}টি অর্ডার`)} />
        {d.profit.costed ? <ProfitStat label={tt("Profit today", "আজকের লাভ")} loss={tt("Loss today", "আজকের লোকসান")} p={d.profit.today} /> : <Stat icon={CurrencyDollar} label={tt("Profit today", "আজকের লাভ")} value="–" note={tt("Enter cost prices to see profit", "লাভ দেখতে কেনা দাম দিন")} to="/stock" />}
        <Stat icon={Cash} label={tt("Cash in the shop now", "এখন দোকানে নগদ টাকা")} value={taka(d.money.drawer)} note={tt("Count it with Close the day", "“দিন শেষ” দিয়ে গুনে নিন")} to="/counter" />
      </Group>

      {/* ---------- how website orders turn out: what the order desk and the couriers are doing ---------- */}
      <List title="Website orders, last 30 days" bn="ওয়েবসাইটের অর্ডার, গত ৩০ দিন" rows={[
        { label: tt("Confirmation rate", "নিশ্চিত হওয়ার হার"), value: rate(d.kpis.rates.confirmation_rate), to: "/cod-queue",
          note: tt(`${d.kpis.rates.confirmed} confirmed of ${d.kpis.rates.confirmed + d.kpis.rates.refused} answered on the call`, `কলে উত্তর পাওয়া ${d.kpis.rates.confirmed + d.kpis.rates.refused}টির মধ্যে ${d.kpis.rates.confirmed}টি নিশ্চিত`) },
        { label: tt("Delivery success rate", "ডেলিভারি সফলতার হার"), value: rate(d.kpis.rates.delivery_rate), to: "/cod-queue?tab=in_transit", alert: (d.kpis.rates.delivery_rate ?? 100) < 80,
          note: tt(`${d.kpis.rates.delivered} delivered · ${d.kpis.rates.returned} brought back by the courier`, `${d.kpis.rates.delivered}টি ডেলিভারি · ${d.kpis.rates.returned}টি কুরিয়ার ফেরত এনেছে`) },
        { label: tt("Cancellation rate", "বাতিলের হার"), value: rate(d.kpis.rates.cancellation_rate), to: "/cod-queue?tab=cancelled", alert: (d.kpis.rates.cancellation_rate ?? 0) > 20,
          note: tt(`${d.kpis.rates.cancelled} of ${d.kpis.rates.placed} orders: refused, cancelled or brought back`, `${d.kpis.rates.placed}টির মধ্যে ${d.kpis.rates.cancelled}টি: নেয়নি, বাতিল বা ফেরত`) },
      ]} />

      {/* ---------- look at these first: stock that is expiring, gone, or not moving ---------- */}
      <section className="space-y-2">
        <Text weight="plus" className="px-1"><T en="Look at these first" bn="আগে এগুলো দেখুন" /></Text>
        <div className="grid items-start gap-3 md:grid-cols-2 xl:grid-cols-4">
          <Watch title="Expired" bn="মেয়াদ শেষ" tone="red" count={d.attention.expired_count} rows={d.attention.expired} to="/stock"
            empty={d.attention.with_expiry ? tt("Nothing on the shelf has expired.", "স্টকের কোনো মালের মেয়াদ শেষ হয়নি।") : tt("No expiry dates entered yet. Add them on the Inventory page.", "এখনো কোনো মেয়াদ দেওয়া হয়নি। স্টক পাতায় দিন।")}
            right={(p) => `${month(p.expiry!)}${p.pieces != null ? tt(` · ${p.pieces} pcs`, ` · ${p.pieces} পিস`) : ""}`} />
          <Watch title="Expiring in 90 days" bn="মেয়াদ শেষ হচ্ছে" tone="orange" count={d.attention.expiring_count} rows={d.attention.expiring} to="/stock"
            empty={tt("Nothing expires in the next 90 days.", "আগামী 90 দিনে কোনো মালের মেয়াদ শেষ হচ্ছে না।")}
            right={(p) => tt(`${p.days} days${p.pieces != null ? ` · ${p.pieces} pcs` : ""}`, `${p.days} দিন${p.pieces != null ? ` · ${p.pieces} পিস` : ""}`)} />
          <Watch title="Out of stock" bn="স্টক শেষ" tone="red" count={d.attention.out_count} rows={d.attention.out} to="/stock?filter=out"
            empty={tt("Nothing counted is out of stock.", "গোনা কোনো পণ্যের স্টক শেষ হয়নি।")}
            right={(p) => (p.sold ? tt(`${p.sold} sold this month`, `এ মাসে ${p.sold}টি বিক্রি`) : tt("none sold", "বিক্রি হয়নি"))} />
          <Watch title="Not selling" bn="বিক্রি হচ্ছে না" tone="grey" count={d.attention.not_selling_count} rows={d.attention.not_selling} to="/stock"
            empty={tt("Everything in stock sold at least once in 30 days.", "স্টকের সব পণ্য 30 দিনে অন্তত একবার বিক্রি হয়েছে।")}
            right={(p) => `${tt(`${p.stocked} in stock`, `স্টকে ${p.stocked}টি`)}${p.value ? ` · ${taka(p.value)}` : ""}`} />
        </div>
      </section>

      {/* ---------- money that is not in the drawer yet, or is already spoken for ---------- */}
      <List title="Money" bn="টাকা" rows={[
        { label: tt("COD money not received yet", "ক্যাশ অন ডেলিভারির টাকা আসা বাকি"), value: taka(d.money.cod_due.total), to: "/cod-queue",
          note: tt(`${d.money.cod_due.orders} order${d.money.cod_due.orders === 1 ? "" : "s"} not paid yet`, `${d.money.cod_due.orders}টি অর্ডারের টাকা এখনো আসেনি`) },
        { label: tt("You owe suppliers", "সাপ্লায়ারের বাকি"), value: taka(d.money.supplier_due), to: "/purchases", alert: d.money.supplier_due > 0,
          note: d.money.supplier_due ? tt("Pay them on the Purchases page", "“মাল কেনা” পাতায় টাকা দিন") : tt("Nothing owed", "বাকি নেই") },
        { label: tt("Customers owe you", "ক্রেতাদের কাছে বাকি"), value: taka(d.money.customer_due?.total || 0), to: "/counter", alert: (d.money.customer_due?.total || 0) > 0,
          note: d.money.customer_due?.customers ? tt(`${d.money.customer_due.customers} customer${d.money.customer_due.customers === 1 ? "" : "s"} bought on credit · collect at the till (Dues)`, `${d.money.customer_due.customers} জন ক্রেতা বাকিতে নিয়েছে · কাউন্টারে “বাকি” থেকে নিন`) : tt("Nobody bought on credit", "কেউ বাকিতে নেয়নি") },
        { label: tt("Refunds today", "আজ ফেরত দেওয়া টাকা"), value: taka(d.today_split.refunds),
          note: tt(`Returns at the counter · ${diff === 0 ? "sales same as yesterday" : `sales ${taka(Math.abs(diff))} ${diff > 0 ? "up" : "down"} on yesterday`}`, `কাউন্টারে ফেরত · ${diff === 0 ? "বিক্রি গতকালের সমান" : `বিক্রি গতকালের চেয়ে ${taka(Math.abs(diff))} ${diff > 0 ? "বেশি" : "কম"}`}`) },
        { label: tt("Expenses this month", "এই মাসের খরচ"), value: taka(d.money.expenses_month), to: "/expenses", note: tt("Rent, salaries, ads and the rest", "ভাড়া, বেতন, বিজ্ঞাপন ও অন্যান্য") },
        { label: tt("Stock value", "স্টকে যত টাকার মাল"), value: taka(d.money.stock_value), to: "/stock", note: tt(`${d.money.stock_units} pieces at cost price`, `${d.money.stock_units} পিস, কেনা দামে`) },
      ]} />

      {/* ---------- tax: what the shop holds for the government ---------- */}
      {d.tax.settings.on && (
        <List title={`${d.tax.settings.name} ${d.tax.settings.rate}%`} bn={`${d.tax.settings.name} ${d.tax.settings.rate}%`} rows={[
          { label: tt(`${d.tax.settings.name} to pay, this month so far`, `এই মাসে এ পর্যন্ত ${d.tax.settings.name} দিতে হবে`), value: taka(d.tax.this_month.to_pay), to: "/tax", alert: d.tax.this_month.to_pay > 0,
            note: d.tax.this_month.credit ? tt(`You have ${taka(d.tax.this_month.credit)} credit`, `আপনার ${taka(d.tax.this_month.credit)} জমা আছে`) : tt(`${taka(d.tax.this_month.collected)} collected − ${taka(d.tax.this_month.paid)} paid on purchases`, `আদায় ${taka(d.tax.this_month.collected)} − মাল কেনায় দেওয়া ${taka(d.tax.this_month.paid)}`) },
          { label: tt(`${d.tax.settings.name} to pay for last month`, `গত মাসের ${d.tax.settings.name} দিতে হবে`), value: taka(d.tax.last_month.to_pay), to: "/tax",
            note: tt(`${taka(d.tax.last_month.collected)} collected − ${taka(d.tax.last_month.paid)} paid`, `আদায় ${taka(d.tax.last_month.collected)} − দেওয়া ${taka(d.tax.last_month.paid)}`) },
        ]} />
      )}

      {/* ---------- the last 30 days ---------- */}
      <Group title="Last 30 days" bn="গত ৩০ দিন">
        <Stat icon={ShoppingBag} label={tt("Sales", "বিক্রি")} value={taka(d.month.total)} note={tt(`${d.month.orders} orders · ${share}% at the counter · last 7 days ${taka(d.week.total)}`, `${d.month.orders}টি অর্ডার · ${share}% কাউন্টারে · গত 7 দিনে ${taka(d.week.total)}`)} />
        {d.profit.costed ? <ProfitStat label={tt("Profit", "লাভ")} loss={tt("Loss", "লোকসান")} p={d.profit.month} /> : <Stat icon={CurrencyDollar} label={tt("Profit", "লাভ")} value="–" note={tt("Enter cost prices to see profit", "লাভ দেখতে কেনা দাম দিন")} to="/stock" />}
        {d.profit.costed ? (
          <Stat icon={CurrencyDollar} label={d.profit.net < 0 ? tt("Net loss", "খরচ বাদে লোকসান") : tt("Net profit", "খরচ বাদে লাভ")} value={taka(Math.abs(d.profit.net))} bad={d.profit.net < 0}
            note={d.profit.expenses || d.profit.written_off ? tt(`${taka(d.profit.month.profit)} profit − ${taka(d.profit.expenses)} expenses${d.profit.written_off ? ` − ${taka(d.profit.written_off)} written off` : ""}`, `লাভ ${taka(d.profit.month.profit)} − খরচ ${taka(d.profit.expenses)}${d.profit.written_off ? ` − বাদ দেওয়া মাল ${taka(d.profit.written_off)}` : ""}`) : tt("No expenses entered yet", "এখনো কোনো খরচ তোলা হয়নি")} to="/expenses" />
        ) : <Stat icon={ShoppingBag} label={tt("Average order", "গড় অর্ডার")} value={taka(average)} note={tt("What one customer spends", "একজন ক্রেতা গড়ে যত টাকার কেনে")} />}
      </Group>

      {/* what stops the profit figures being complete */}
      {d.setup.without_cost > 0 && (
        <Container className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
          <Text size="small"><span className="txt-compact-small-plus tabular-nums">{tt(`${d.setup.without_cost} of ${d.setup.products} products`, `${d.setup.products}টির মধ্যে ${d.setup.without_cost}টি পণ্যের`)}</span> <T en="have no cost price yet, so their sales are left out of profit." bn="কেনা দাম নেই, তাই এদের বিক্রি লাভের হিসাবে ধরা হয়নি।" /></Text>
          <Link to="/stock" className="txt-compact-small-plus text-ui-fg-interactive hover:text-ui-fg-interactive-hover"><T en="Add cost prices" bn="কেনা দাম দিন" /></Link>
        </Container>
      )}

      {d.profit.costed && (
        <>
          <Container className="divide-y p-0">
            <div className="px-5 py-3">
              <Text weight="plus"><T en="Profit by product" bn="কোন পণ্যে কত লাভ" /></Text>
              <Text size="xsmall" className="max-w-[90ch] tabular-nums text-ui-fg-muted">
                {tt('Last 30 days. Profit is the selling price minus the cost price. Rent, salaries and other running costs come off in "Net profit" above.', "গত 30 দিন। লাভ মানে বিক্রি দাম থেকে কেনা দাম বাদ। ভাড়া, বেতন ও অন্য খরচ উপরের “খরচ বাদে লাভ”-এ বাদ যায়।")}
                {d.profit.month.unknown_units ? <> {tt(`${d.profit.month.unknown_units} units (${taka(d.profit.month.unknown_sales)}) were sold with no cost price and are left out.`, `${d.profit.month.unknown_units}টি (${taka(d.profit.month.unknown_sales)}) কেনা দাম ছাড়া বিক্রি হয়েছে, এগুলো ধরা হয়নি।`)} <Link to="/stock" className="text-ui-fg-interactive"><T en="Add cost prices" bn="কেনা দাম দিন" /></Link></> : null}
              </Text>
            </div>
            {!d.profit.best.length && <Text size="small" className="px-5 py-6 text-ui-fg-muted"><T en="No product with a cost price has been sold in the last 30 days." bn="গত 30 দিনে কেনা দাম দেওয়া কোনো পণ্য বিক্রি হয়নি।" /></Text>}
            {[...d.profit.best.filter((r) => r.profit >= 0), ...d.profit.losing].map((r) => (
              <div key={r.title} className="flex items-center gap-3 px-5 py-2.5">
                <Thumb src={r.thumbnail} />
                <Text size="small" className="line-clamp-2 min-w-0 flex-1" title={r.title}>{r.title}</Text>
                <Text size="small" className="hidden w-44 text-right tabular-nums text-ui-fg-muted sm:block">{tt(`${r.units} sold`, `${r.units}টি বিক্রি`)} · {taka(r.sales)} − {taka(r.cost)}</Text>
                {r.profit < 0
                  ? <Badge size="2xsmall" color="red" className="tabular-nums">{tt("Loss", "লোকসান")} {taka(-r.profit)}</Badge>
                  : <Text size="small" weight="plus" className="w-24 text-right tabular-nums">{taka(r.profit)}</Text>}
              </div>
            ))}
          </Container>
        </>
      )}

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Container className="divide-y p-0">
          <PageHead title={tt("Sales per day", "প্রতিদিনের বিক্রি")} hint={tt("Value of orders placed each day, cancelled orders left out. Cash-on-delivery orders count on the day they are ordered, not the day the cash arrives.", "প্রতিদিন যত টাকার অর্ডার এসেছে, বাতিল অর্ডার বাদে। ক্যাশ অন ডেলিভারির অর্ডার যেদিন অর্ডার হয় সেদিনের হিসাবে ধরা হয়, টাকা আসার দিনে নয়।")}>
            <Pills label={tt("View", "দেখার ধরন")} tabs={VIEWS.map((v) => ({ key: v.key, label: tt(v.label, v.bn) }))} value={view} onChange={setView} />
          </PageHead>
          {view === "chart" ? (
            <div className="px-5 py-4"><SalesChart days={d.days} /></div>
          ) : (
            <table className="w-full tabular-nums">
              <thead><tr className="txt-compact-xsmall-plus text-ui-fg-muted">{[tt("Day", "দিন"), tt("Website", "ওয়েবসাইট"), tt("Counter", "কাউন্টার"), tt("Total", "মোট"), tt("Orders", "অর্ডার")].map((h, i) => <th key={h} scope="col" className={`px-5 py-2 font-medium ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
              <tbody>
                {[...d.days].reverse().map((day) => (
                  <tr key={day.date} className="txt-compact-small border-t border-ui-border-base">
                    <th scope="row" className="px-5 py-2 text-left font-normal">{dayLabel(day.date, true)}</th>
                    <td className="px-5 py-2 text-right">{taka(day.online)}</td>
                    <td className="px-5 py-2 text-right">{taka(day.counter)}</td>
                    <td className="px-5 py-2 text-right font-medium">{taka(day.online + day.counter)}</td>
                    <td className="px-5 py-2 text-right">{day.orders}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Container>

        <Container className="divide-y p-0">
          <div className="px-5 py-3"><Text weight="plus"><T en="Waiting for you" bn="আপনার অপেক্ষায়" /></Text></div>
          <Todo count={d.waiting.to_confirm} label={tt("Orders to confirm", "নিশ্চিত করার অর্ডার")} to="/cod-queue" />
          <Todo count={d.waiting.to_ship} label={tt("Orders to ship", "পাঠানোর অর্ডার")} to="/cod-queue" />
          <Todo count={d.waiting.in_transit} label={tt("Parcels with the courier", "কুরিয়ারে থাকা পার্সেল")} to="/cod-queue" />
          <Todo count={d.support.overdue} label={tt("Support tickets overdue", "দেরি হওয়া সাপোর্ট টিকিট")} to="/support" alert />
          <Todo count={d.support.open} label={tt("Support tickets open", "খোলা সাপোর্ট টিকিট")} to="/support" />
          <Todo count={d.reviews_pending} label={tt("Reviews to approve", "অনুমোদনের অপেক্ষায় রিভিউ")} to="/reviews" />
          <Todo count={d.stock.out} label={tt("Products out of stock", "স্টক শেষ পণ্য")} to="/stock?filter=out" alert />
        </Container>
      </div>

      <div className="grid items-start gap-3 lg:grid-cols-2">
        <Container className="divide-y p-0">
          <div className="px-5 py-3"><Text weight="plus"><T en="Best sellers" bn="বেশি বিক্রি হওয়া পণ্য" /></Text><Text size="xsmall" className="text-ui-fg-muted"><T en="By units sold in the last 30 days" bn="গত 30 দিনে কয়টি বিক্রি হয়েছে, সে হিসাবে" /></Text></div>
          {!d.top_products.length && <Text size="small" className="px-5 py-6 text-ui-fg-muted"><T en="No sales in the last 30 days yet." bn="গত 30 দিনে এখনো কোনো বিক্রি নেই।" /></Text>}
          {d.top_products.map((p) => (
            <div key={p.title} className="flex items-center gap-3 px-5 py-2.5">
              <Thumb src={p.thumbnail} />
              <Text size="small" className="line-clamp-2 min-w-0 flex-1" title={p.title}>{p.title}</Text>
              <Text size="small" weight="plus" className="tabular-nums">{tt(`${p.units} sold`, `${p.units}টি বিক্রি`)}</Text>
              <Text size="small" className="w-20 text-right tabular-nums text-ui-fg-muted">{taka(p.value)}</Text>
            </div>
          ))}
        </Container>

        <Container className="divide-y p-0">
          <div className="px-5 py-3"><Text weight="plus"><T en="Running low" bn="কমে গেছে" /></Text><Text size="xsmall" className="tabular-nums text-ui-fg-muted">{tt(`${d.stock.counted} product${d.stock.counted === 1 ? " has" : "s have"} a stock count · ${d.stock.out} out of stock`, `${d.stock.counted}টি পণ্য গোনা হয়েছে · ${d.stock.out}টির স্টক শেষ`)}</Text></div>
          {!d.stock.counted ? (
            <Text size="small" className="max-w-[60ch] px-5 py-6 text-ui-fg-muted"><T en="No product has a stock count yet, so nothing can run low. Count products on the" bn="এখনো কোনো পণ্য গোনা হয়নি, তাই কোনটা কমেছে বলা যাচ্ছে না। পণ্য গুনে তুলুন" /> <Link to="/stock" className="text-ui-fg-interactive"><T en="Stock" bn="স্টক" /></Link> <T en="page." bn="পাতায়।" /></Text>
          ) : !d.stock.low.length ? (
            <Text size="small" className="px-5 py-6 text-ui-fg-muted"><T en="Nothing is running low." bn="কোনো পণ্য কমে যায়নি।" /></Text>
          ) : d.stock.low.map((p) => (
            <Link key={p.product_id} to={`/products/${p.product_id}`} className="flex items-center gap-3 px-5 py-2.5 outline-none transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
              <Thumb src={p.thumbnail} />
              <Text size="small" className="line-clamp-2 min-w-0 flex-1" title={p.title}>{p.title}</Text>
              <Badge size="2xsmall" color="orange" className="tabular-nums">{tt(`${p.available} left`, `${p.available}টি আছে`)}</Badge>
            </Link>
          ))}
        </Container>
      </div>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Dashboard", icon: ChartBar })
export default DashboardPage

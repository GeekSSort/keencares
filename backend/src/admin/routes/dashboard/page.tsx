import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChartBar } from "@medusajs/icons"
import { Badge, Container, Skeleton, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { LoadError, PageHead, Pills } from "../../components/kc"
import { taka } from "../../lib/kc"
import { sdk } from "../../lib/sdk"

type Sum = { total: number; orders: number }
type Day = { date: string; online: number; counter: number; orders: number }
type Profit = { sales: number; cost: number; profit: number; margin: number; units: number; unknown_units: number; unknown_sales: number }
type Earned = { title: string; thumbnail: string | null; units: number; sales: number; cost: number; profit: number }
type Data = {
  profit: { today: Profit; week: Profit; month: Profit; expenses: number; net: number; costed: number; best: Earned[]; losing: Earned[] }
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
const SERIES = [{ key: "online", label: "Website", color: "var(--s-online)" }, { key: "counter", label: "Counter", color: "var(--s-counter)" }] as const

function SalesChart({ days }: { days: Day[] }) {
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
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Sales per day for the last ${days.length} days, website and counter`} onMouseLeave={() => setAt(null)}>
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
            <g key={day.date} className="col" tabIndex={0} role="img" aria-label={`${dayLabel(day.date, true)}: website ${taka(day.online)}, counter ${taka(day.counter)}, ${day.orders} orders`}
              onMouseEnter={() => setAt(i)} onFocus={() => setAt(i)} onBlur={() => setAt(null)}>
              <rect className="hit" x={left + band * i} y={top} width={band} height={H - top - bottom} fill="transparent" />
              {hOnline > 0 && <path d={roundTop(x, base - hOnline, bar, hOnline, hCounter > 0 ? 0 : 4)} fill="var(--s-online)" />}
              {hCounter > 0 && <path d={roundTop(x, base - hOnline - gap - hCounter, bar, hCounter, 4)} fill="var(--s-counter)" />}
              {(i % 2 === days.length % 2 || i === days.length - 1) && i !== days.length - 2 && (
                <text x={left + band * i + band / 2} y={H - 6} textAnchor="middle" fontSize={11} fill="var(--fg-muted)">{i === days.length - 1 ? "Today" : dayLabel(day.date)}</text>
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
              <Text size="xsmall" className="flex-1 text-ui-fg-subtle">{s.label}</Text>
              <Text size="xsmall" weight="plus">{taka(d[s.key])}</Text>
            </div>
          ))}
          <div className="mt-1.5 flex justify-between border-t border-ui-border-base pt-1.5 tabular-nums">
            <Text size="xsmall" className="text-ui-fg-subtle">{d.orders} order{d.orders === 1 ? "" : "s"}</Text>
            <Text size="xsmall" weight="plus">{taka(d.online + d.counter)}</Text>
          </div>
        </div>
      )}
      <div className="mt-2 flex gap-4">
        {SERIES.map((s) => (
          <span key={s.key} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} /><Text size="xsmall" className="text-ui-fg-subtle">{s.label}</Text></span>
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

const Stat = ({ label, value, note }: { label: string; value: string; note?: string }) => (
  <Container className="p-5">
    <Text size="small" className="text-ui-fg-subtle">{label}</Text>
    <p className="mt-1 text-[28px] font-semibold leading-none tracking-tight tabular-nums text-ui-fg-base">{value}</p>
    {note && <Text size="xsmall" className="mt-2 tabular-nums text-ui-fg-muted">{note}</Text>}
  </Container>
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
const ProfitStat = ({ label, p }: { label: string; p: Profit }) => (
  <Container className="p-5">
    <Text size="small" className="text-ui-fg-subtle">{p.profit < 0 ? label.replace("Profit", "Loss") : label}</Text>
    <p className={`mt-1 text-[28px] font-semibold leading-none tracking-tight tabular-nums ${p.profit < 0 ? "text-ui-fg-error" : "text-ui-fg-base"}`}>{taka(Math.abs(p.profit))}</p>
    <Text size="xsmall" className="mt-2 tabular-nums text-ui-fg-muted">
      {p.units ? `${taka(p.sales)} sales − ${taka(p.cost)} cost · ${p.margin}% margin` : "No sales of products with a cost price"}
    </Text>
  </Container>
)

const VIEWS = [{ key: "chart", label: "Chart" }, { key: "table", label: "Table" }] as const

const DashboardPage = () => {
  const [view, setView] = useState<(typeof VIEWS)[number]["key"]>("chart")
  const { data: d, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-dashboard"], queryFn: () => sdk.client.fetch<Data>("/admin/kc/dashboard"), refetchInterval: 60_000 })

  if (isError) return <Container className="p-0"><LoadError what="the dashboard" onRetry={() => refetch()} /></Container>
  if (isLoading || !d) {
    return (
      <div className="flex flex-col gap-3" aria-busy="true" aria-label="Loading dashboard">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28 rounded-lg" />)}</div>
        <Skeleton className="h-72 rounded-lg" />
      </div>
    )
  }

  const diff = d.today.total - d.yesterday.total
  const average = d.month.orders ? d.month.total / d.month.orders : 0
  const share = d.month.total ? Math.round((d.month_counter.total / d.month.total) * 100) : 0
  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Sales today" value={taka(d.today.total)} note={`${d.today.orders} order${d.today.orders === 1 ? "" : "s"} · ${diff === 0 ? "same as yesterday" : `${taka(Math.abs(diff))} ${diff > 0 ? "more" : "less"} than yesterday`}`} />
        <Stat label="Last 7 days" value={taka(d.week.total)} note={`${d.week.orders} orders`} />
        <Stat label="Last 30 days" value={taka(d.month.total)} note={`${d.month.orders} orders · ${share}% at the counter`} />
        <Stat label="Average order" value={taka(average)} note="over the last 30 days" />
      </div>

      {/* profit: only as good as the cost prices entered on the Inventory page */}
      {!d.profit.costed ? (
        <Container className="px-5 py-4">
          <Text weight="plus">Profit</Text>
          <Text size="small" className="max-w-[70ch] text-ui-fg-subtle">To see profit and loss, enter what each product costs you to buy. Add the cost price on the <Link to="/stock" className="text-ui-fg-interactive">Inventory</Link> page; profit appears here as soon as a product with a cost price is sold.</Text>
        </Container>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <ProfitStat label="Profit today" p={d.profit.today} />
            <ProfitStat label="Profit, last 7 days" p={d.profit.week} />
            <ProfitStat label="Profit, last 30 days" p={d.profit.month} />
            {/* what is left after the running costs from the Expenses page */}
            <Container className="p-5">
              <Text size="small" className="text-ui-fg-subtle">{d.profit.net < 0 ? "Net loss, last 30 days" : "Net profit, last 30 days"}</Text>
              <p className={`mt-1 text-[28px] font-semibold leading-none tracking-tight tabular-nums ${d.profit.net < 0 ? "text-ui-fg-error" : "text-ui-fg-base"}`}>{taka(Math.abs(d.profit.net))}</p>
              <Text size="xsmall" className="mt-2 tabular-nums text-ui-fg-muted">
                {d.profit.expenses ? <>{taka(d.profit.month.profit)} profit − {taka(d.profit.expenses)} <Link to="/expenses" className="text-ui-fg-interactive">expenses</Link></> : <>No expenses entered. <Link to="/expenses" className="text-ui-fg-interactive">Add rent, salaries, ads</Link></>}
              </Text>
            </Container>
          </div>
          <Container className="divide-y p-0">
            <div className="px-5 py-3">
              <Text weight="plus">Profit by product</Text>
              <Text size="xsmall" className="max-w-[90ch] tabular-nums text-ui-fg-muted">
                Last 30 days. Profit is the selling price minus the cost price. Rent, salaries and other running costs come off in "Net profit" above.
                {d.profit.month.unknown_units ? <> {d.profit.month.unknown_units} units ({taka(d.profit.month.unknown_sales)}) were sold with no cost price and are left out. <Link to="/stock" className="text-ui-fg-interactive">Add cost prices</Link></> : null}
              </Text>
            </div>
            {!d.profit.best.length && <Text size="small" className="px-5 py-6 text-ui-fg-muted">No product with a cost price has been sold in the last 30 days.</Text>}
            {[...d.profit.best.filter((r) => r.profit >= 0), ...d.profit.losing].map((r) => (
              <div key={r.title} className="flex items-center gap-3 px-5 py-2.5">
                <Thumb src={r.thumbnail} />
                <Text size="small" className="line-clamp-2 min-w-0 flex-1" title={r.title}>{r.title}</Text>
                <Text size="small" className="hidden w-44 text-right tabular-nums text-ui-fg-muted sm:block">{r.units} sold · {taka(r.sales)} − {taka(r.cost)}</Text>
                {r.profit < 0
                  ? <Badge size="2xsmall" color="red" className="tabular-nums">Loss {taka(-r.profit)}</Badge>
                  : <Text size="small" weight="plus" className="w-24 text-right tabular-nums">{taka(r.profit)}</Text>}
              </div>
            ))}
          </Container>
        </>
      )}

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_320px]">
        <Container className="divide-y p-0">
          <PageHead title="Sales per day" hint="Value of orders placed each day, cancelled orders left out. Cash-on-delivery orders count on the day they are ordered, not the day the cash arrives.">
            <Pills label="View" tabs={VIEWS} value={view} onChange={setView} />
          </PageHead>
          {view === "chart" ? (
            <div className="px-5 py-4"><SalesChart days={d.days} /></div>
          ) : (
            <table className="w-full tabular-nums">
              <thead><tr className="txt-compact-xsmall-plus text-ui-fg-muted">{["Day", "Website", "Counter", "Total", "Orders"].map((h, i) => <th key={h} scope="col" className={`px-5 py-2 font-medium ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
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
          <div className="px-5 py-3"><Text weight="plus">Waiting for you</Text></div>
          <Todo count={d.waiting.to_confirm} label="Orders to confirm" to="/cod-queue" />
          <Todo count={d.waiting.to_ship} label="Orders to ship" to="/cod-queue" />
          <Todo count={d.waiting.in_transit} label="Parcels with the courier" to="/cod-queue" />
          <Todo count={d.support.overdue} label="Support tickets overdue" to="/support" alert />
          <Todo count={d.support.open} label="Support tickets open" to="/support" />
          <Todo count={d.reviews_pending} label="Reviews to approve" to="/reviews" />
          <Todo count={d.stock.out} label="Products out of stock" to="/stock" alert />
        </Container>
      </div>

      <div className="grid items-start gap-3 lg:grid-cols-2">
        <Container className="divide-y p-0">
          <div className="px-5 py-3"><Text weight="plus">Best sellers</Text><Text size="xsmall" className="text-ui-fg-muted">By units sold in the last 30 days</Text></div>
          {!d.top_products.length && <Text size="small" className="px-5 py-6 text-ui-fg-muted">No sales in the last 30 days yet.</Text>}
          {d.top_products.map((p) => (
            <div key={p.title} className="flex items-center gap-3 px-5 py-2.5">
              <Thumb src={p.thumbnail} />
              <Text size="small" className="line-clamp-2 min-w-0 flex-1" title={p.title}>{p.title}</Text>
              <Text size="small" weight="plus" className="tabular-nums">{p.units} sold</Text>
              <Text size="small" className="w-20 text-right tabular-nums text-ui-fg-muted">{taka(p.value)}</Text>
            </div>
          ))}
        </Container>

        <Container className="divide-y p-0">
          <div className="px-5 py-3"><Text weight="plus">Running low</Text><Text size="xsmall" className="tabular-nums text-ui-fg-muted">{d.stock.counted} product{d.stock.counted === 1 ? " has" : "s have"} a stock count · {d.stock.out} out of stock</Text></div>
          {!d.stock.counted ? (
            <Text size="small" className="max-w-[60ch] px-5 py-6 text-ui-fg-muted">No product has a stock count yet, so nothing can run low. Count products on the <Link to="/stock" className="text-ui-fg-interactive">Stock</Link> page.</Text>
          ) : !d.stock.low.length ? (
            <Text size="small" className="px-5 py-6 text-ui-fg-muted">Nothing is running low.</Text>
          ) : d.stock.low.map((p) => (
            <Link key={p.product_id} to={`/products/${p.product_id}`} className="flex items-center gap-3 px-5 py-2.5 outline-none transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
              <Thumb src={p.thumbnail} />
              <Text size="small" className="line-clamp-2 min-w-0 flex-1" title={p.title}>{p.title}</Text>
              <Badge size="2xsmall" color="orange" className="tabular-nums">{p.available} left</Badge>
            </Link>
          ))}
        </Container>
      </div>
    </div>
  )
}

export const config = defineRouteConfig({ label: "Dashboard", icon: ChartBar })
export default DashboardPage

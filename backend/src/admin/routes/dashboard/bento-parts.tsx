import { Text } from "@medusajs/ui"
import { useState } from "react"
import { Link } from "react-router-dom"
import { taka } from "../../lib/kc"
import { useT } from "../../lib/lang"
import { Day, Row } from "./types"
import { dayLabel } from "./format"
import { useMounted } from "./hooks"
import { STATUS, tint } from "../../lib/colors"

/* ====================================================================================================================
 * Bento layout for wide screens (1280px and up): the same figures as the list layout below, as a grid of tiles with
 * motion (a count-up, bars that grow) and one solid-colour tile for profit. Phones and narrow windows keep the list
 * layout. Every figure still comes from the same data and keeps the label / figure / note <p> order the e2e helper reads.
 * ==================================================================================================================== */
export const GREEN = "#00873F", LIME = "#BDEB3B", INK = "#10201A"
export const EASE = "cubic-bezier(0.22, 1, 0.36, 1)"

export const BTile = ({ className = "", solid, children }: { className?: string; solid?: boolean; children: React.ReactNode }) => (
  <section className={`relative flex min-w-0 flex-col overflow-hidden rounded-[22px] p-5 ${solid ? "" : "bg-ui-bg-base shadow-elevation-card-rest"} ${className}`} style={solid ? { background: GREEN, color: "#fff" } : undefined}>{children}</section>
)
export const BHead = ({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) => (
  <header className="mb-3 flex items-center justify-between gap-3"><Text size="small" weight="plus" className="text-ui-fg-subtle">{children}</Text>{right}</header>
)
export const Chip = ({ children, tone }: { children: React.ReactNode; tone: "up" | "down" | "flat" }) => (
  <span className="inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-semibold tabular-nums" style={tone === "up" ? { background: tint(STATUS.ok, 13), color: STATUS.ok } : tone === "down" ? { background: tint(STATUS.bad, 15), color: STATUS.bad } : { background: "var(--bg-subtle)", color: "var(--fg-subtle)" }}>{children}</span>
)

/** The last 14 days as a strip of bars: the number grows to fit, today is the green one. */
export function DayStrip({ days }: { days: Day[] }) {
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
            className="flex-1 rounded-[6px] outline-hidden focus-visible:shadow-borders-focus"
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
export const RateRow = ({ label, value, note, to, alert, pct }: { label: string; value: string; note: string; to: string; alert?: boolean; pct: number | null }) => {
  const mounted = useMounted()
  return (
    <Link to={to} className="group block rounded-2xl px-3 py-3 outline-hidden transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3">
        <Text size="small">{label}</Text>
        <p className={`col-start-2 row-span-2 row-start-1 text-[26px] font-semibold leading-none tracking-tight tabular-nums ${alert ? "text-ui-tag-orange-text" : "text-ui-fg-base"}`}>{value}</p>
        <Text size="xsmall" className="tabular-nums text-ui-fg-muted">{note}</Text>
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-ui-bg-subtle" aria-hidden>
        <div className="h-full rounded-full" style={{ width: mounted ? `${pct ?? 0}%` : "0%", background: alert ? STATUS.warn : STATUS.ok, transition: `width 1000ms ${EASE} 250ms` }} />
      </div>
    </Link>
  )
}
export const MiniRow = ({ label, value, note, to, alert }: Row) => {
  const body = (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 px-3 py-2.5">
      <Text size="small">{label}</Text>
      <p className={`col-start-2 row-span-2 row-start-1 text-[17px] font-semibold tabular-nums ${alert ? "text-ui-tag-orange-text" : "text-ui-fg-base"}`}>{value}</p>
      {note && <Text size="xsmall" className="tabular-nums text-ui-fg-muted">{note}</Text>}
    </div>
  )
  return to ? <Link to={to} className="block rounded-2xl outline-hidden transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">{body}</Link> : body
}
export const Count = ({ n, label, to, tone }: { n: number; label: string; to: string; tone: "red" | "orange" | "grey" }) => (
  <Link to={to} className="flex flex-col justify-between rounded-2xl bg-ui-bg-subtle p-4 outline-hidden transition-colors hover:bg-ui-bg-subtle-hover focus-visible:shadow-borders-focus">
    <Text size="small" className="text-ui-fg-subtle">{label}</Text>
    <p className={`mt-3 text-[34px] font-semibold leading-none tabular-nums ${!n ? "text-ui-fg-muted" : tone === "red" ? "text-ui-fg-error" : tone === "orange" ? "text-ui-tag-orange-text" : "text-ui-fg-base"}`}>{n}</p>
  </Link>
)


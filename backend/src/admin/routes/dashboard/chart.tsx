import { Text } from "@medusajs/ui"
import { useState } from "react"
import { taka } from "../../lib/kc"
import { useT } from "../../lib/lang"
import { Day } from "./types"
import { dayLabel, short } from "./format"

/**
 * Daily sales for the last 14 days, website and counter stacked. Two series, so the two colours are a fixed pair
 * that stays apart for colour-blind readers (checked with the dataviz palette validator against both surfaces);
 * the legend, the tooltip and the table view mean colour is never the only way to tell them apart.
 */
export const VIZ_CSS = `
.kc-viz{--s-online:#00873F;--s-counter:#2a78d6;--grid:var(--border-base)}
.dark .kc-viz{--s-online:#2FA866;--s-counter:#3987e5}
.kc-viz .col:focus-visible{outline:none}
.kc-viz .col:hover .hit,.kc-viz .col:focus-visible .hit{fill:var(--bg-subtle-hover)}
`
export const SERIES = [{ key: "online", label: "Website", bn: "ওয়েবসাইট", color: "var(--s-online)" }, { key: "counter", label: "Counter", bn: "কাউন্টার", color: "var(--s-counter)" }] as const

export function SalesChart({ days }: { days: Day[] }) {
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
export const roundTop = (x: number, y: number, w: number, h: number, r: number) => {
  const k = Math.min(r, h, w / 2)
  return `M${x},${y + h}V${y + k}Q${x},${y} ${x + k},${y}H${x + w - k}Q${x + w},${y} ${x + w},${y + k}V${y + h}Z`
}

export const VIEWS = [{ key: "chart", label: "Chart", bn: "চার্ট" }, { key: "table", label: "Table", bn: "টেবিল" }] as const

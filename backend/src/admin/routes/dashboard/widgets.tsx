import { ArrowRightMini, CurrencyDollar } from "@medusajs/icons"
import { Button, Badge, Container, Text } from "@medusajs/ui"
import { useState } from "react"
import { Link } from "react-router-dom"
import { taka } from "../../lib/kc"
import { T, useT } from "../../lib/lang"
import { Profit, Row, Shelf } from "./types"

/**
 * One figure. `to` makes the whole tile a link to the page where it is dealt with, shown by an arrow so the owner
 * can tell which tiles open something; `icon` says at a glance what the figure is about; `alert` / `bad` colour it.
 */
export const Stat = ({ label, value, note, to, alert, bad, icon: Icon }: { label: string; value: string; note?: string; to?: string; alert?: boolean; bad?: boolean; icon?: React.ComponentType<{ className?: string }> }) => {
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
    ? <Link to={to} className="group block rounded-lg bg-ui-bg-base p-5 shadow-elevation-card-rest outline-hidden transition-shadow hover:shadow-elevation-card-hover focus-visible:shadow-borders-focus">{body}</Link>
    : <Container className="p-5">{body}</Container>
}

/** One list of products the owner should look at: a count that opens into the list when tapped. */
export function Watch({ title, bn, count, tone, empty, rows, right, to }: { title: string; bn: string; count: number; tone: "red" | "orange" | "grey"; empty: string; rows: Shelf[]; right: (p: Shelf) => string; to: string }) {
  // closed until tapped: the owner sees the four counts at a glance and opens only the one that needs a look
  const [open, setOpen] = useState(false)
  const tt = useT()
  return (
    <Container className="divide-y p-0">
      <button type="button" aria-expanded={open} onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center justify-between gap-3 rounded-lg px-5 py-4 text-left outline-hidden transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
        <span>
          <Text weight="plus"><T en={title} bn={bn} /></Text>
        </span>
        <span className="flex items-center gap-2">
          <span className={`text-[28px] font-semibold leading-none tabular-nums ${!count ? "text-ui-fg-muted" : tone === "red" ? "text-ui-fg-error" : tone === "orange" ? "text-ui-tag-orange-text" : "text-ui-fg-base"}`}>{count}</span>
          <span aria-hidden className={`text-ui-fg-muted transition-transform duration-200 ${open ? "rotate-180" : ""}`}>▾</span>
        </span>
      </button>
      {open && (!rows.length ? <Text size="small" className="px-5 py-5 text-ui-fg-muted">{empty}</Text> : rows.map((p) => (
        <Link key={p.product_id} to={to} className="flex items-center gap-3 px-5 py-2 outline-hidden transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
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
export const Group = ({ title, bn, children }: { title: string; bn: string; children: React.ReactNode }) => (
  <section className="space-y-2">
    <Text weight="plus" className="px-1"><T en={title} bn={bn} /></Text>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
  </section>
)

/**
 * The smaller figures as one card of rows (label and note on the left, the figure on the right) instead of a tile each,
 * two columns wide. The label, figure and note are three <p>s in that order, which the e2e `tile()` helper relies on.
 */
export const List = ({ title, bn, rows }: { title: string; bn: string; rows: Row[] }) => (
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
          ? <Link key={r.label} to={r.to} className={`${cls} outline-hidden transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus`}>{body}</Link>
          : <div key={r.label} className={cls}>{body}</div>
      })}
      {rows.length % 2 === 1 && <div aria-hidden className="hidden bg-ui-bg-base sm:block" />}
    </Container>
  </section>
)

/** One thing waiting for staff: the count, what it is, and where to deal with it. */
export const Todo = ({ count, label, to, alert }: { count: number; label: string; to: string; alert?: boolean }) => (
  <Link to={to} className="flex items-center justify-between gap-3 px-5 py-3 outline-hidden transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
    <Text size="small" className={count ? "" : "text-ui-fg-muted"}>{label}</Text>
    <Badge size="2xsmall" className="tabular-nums" color={!count ? "grey" : alert ? "red" : "orange"}>{count}</Badge>
  </Link>
)

export const Thumb = ({ src }: { src: string | null }) =>
  src ? <img src={src} alt="" className="h-9 w-9 shrink-0 rounded-md border border-ui-border-base bg-white object-contain" /> : <div className="h-9 w-9 shrink-0 rounded-md bg-ui-bg-subtle" />

/** Profit for one period. A loss is written as a loss, in red, not as a minus sign to decode. */
export const ProfitStat = ({ label, loss, p }: { label: string; loss: string; p: Profit }) => {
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

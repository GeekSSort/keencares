import { PlusMini } from "@medusajs/icons"
import { Button, Badge, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { taka } from "../../lib/kc"
import { T, useT } from "../../lib/lang"
import { Data } from "./types"
import { rate } from "./format"
import { Thumb } from "./widgets"
import { useCountUp, useMedia } from "./hooks"
import { BHead, BTile, Chip, DayStrip, LIME, MiniRow } from "./bento-parts"
import { STATUS } from "../../lib/colors"

/** The phone's Today page: sales and the 14-day strip first, profit and cash side by side, what needs doing as a swipe row, then short lists. */
export function PhoneDashboard({ d, thisMonth }: { d: Data; thisMonth: string }) {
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
          <Link to="/counter" className="block rounded-xl outline-hidden focus-visible:shadow-borders-focus">
            <Text size="small" className="text-ui-fg-subtle"><T en="Cash in the shop" bn="দোকানে নগদ" /></Text>
            <p className="mt-2 text-[30px] font-semibold leading-none tracking-tight tabular-nums">{taka(d.money.drawer)}</p>
            <Text size="xsmall" className="mt-2 text-ui-fg-muted"><T en="Counted when you close the day" bn="“দিন শেষ” করার সময় গুনে নেওয়া হয়" /></Text>
          </Link>
        </BTile>
      </div>

      <Button className="h-12 w-full" asChild><Link to="/expenses?add=1"><PlusMini /><T en="Add expense" bn="খরচ যোগ করুন" /></Link></Button>

      <section aria-label={tt("Needs you", "আপনার অপেক্ষায়")}>
        <Text size="small" weight="plus" className="mb-2 px-1 text-ui-fg-subtle"><T en="Needs you" bn="আপনার অপেক্ষায়" /></Text>
        {needs.length ? (
          <div className="flex flex-wrap gap-2">
            {needs.map((x) => (
              <Link key={x.label} to={x.to} className="flex h-14 min-w-[44%] grow items-center gap-2.5 rounded-2xl bg-ui-bg-base px-4 shadow-elevation-card-rest outline-hidden focus-visible:shadow-borders-focus">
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
            <Link key={label} to={to} className="rounded-2xl bg-ui-bg-subtle p-3 outline-hidden focus-visible:shadow-borders-focus">
              <p className={`text-[24px] font-semibold leading-none tabular-nums ${alert ? "text-ui-tag-orange-text" : "text-ui-fg-base"}`}>{rate(v)}</p>
              <Text size="xsmall" className="mt-1.5 text-ui-fg-subtle">{label}</Text>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-ui-bg-base" aria-hidden><div className="h-full rounded-full" style={{ width: `${v ?? 0}%`, background: alert ? STATUS.warn : STATUS.ok }} /></div>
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
          {d.profit.costed && d.profit.net !== d.profit.month.profit && <MiniRow label={d.profit.net < 0 ? tt("Net loss", "খরচ বাদে লোকসান") : tt("Net profit", "খরচ বাদে লাভ")} value={taka(Math.abs(d.profit.net))} to="/expenses" alert={d.profit.net < 0} />}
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
          <input id="report-month" name="month" type="month" defaultValue={thisMonth} max={thisMonth} required className="txt-compact-small h-11 min-w-0 flex-1 rounded-md bg-ui-bg-field px-3 text-ui-fg-base shadow-borders-base outline-hidden" />
          <Button variant="secondary" type="submit"><T en="Excel" bn="এক্সেল" /></Button>
          <Button variant="transparent" type="button" onClick={() => window.open(`${import.meta.env.VITE_BACKEND_URL || ""}/admin/kc/report?month=${(document.getElementById("report-month") as HTMLInputElement).value}&format=csv`, "_blank", "noopener")}>CSV</Button>
        </form>
      </details>
    </div>
  )
}

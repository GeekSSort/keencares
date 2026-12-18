import { ArrowRightMini, PlusMini } from "@medusajs/icons"
import { Button, Badge, Text } from "@medusajs/ui"
import { useState } from "react"
import { Link } from "react-router-dom"
import { Pills } from "../../components/kc"
import { taka } from "../../lib/kc"
import { T, useT } from "../../lib/lang"
import { Data } from "./types"
import { dayLabel, rate } from "./format"
import { SalesChart, VIEWS } from "./chart"
import { Thumb } from "./widgets"
import { useCountUp, useMedia, useMounted } from "./hooks"
import { BHead, BTile, Chip, Count, DayStrip, EASE, GREEN, INK, LIME, MiniRow, RateRow } from "./bento-parts"

export function BentoDashboard({ d, thisMonth }: { d: Data; thisMonth: string }) {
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
              <input id="report-month" name="month" type="month" defaultValue={thisMonth} max={thisMonth} required className="txt-compact-small h-8 w-[9.5rem] rounded-md bg-ui-bg-field px-2 text-ui-fg-base shadow-borders-base outline-hidden focus:shadow-borders-interactive-with-active" />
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
            <Link to="/expenses" className="mt-4 rounded-2xl py-2.5 text-center text-[13px] font-semibold outline-hidden transition-transform active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-white" style={{ background: INK, color: LIME }}><T en="Expenses" bn="খরচ" /></Link>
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
        <Link to="/counter" className="group block rounded-xl outline-hidden focus-visible:shadow-borders-focus">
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
          <Link key={t.label} to={t.to} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 outline-hidden transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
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
          <Link key={p.product_id} to={`/products/${p.product_id}`} className="flex items-center gap-3 rounded-xl px-3 py-2 outline-hidden transition-colors hover:bg-ui-bg-base-hover focus-visible:shadow-borders-focus">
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

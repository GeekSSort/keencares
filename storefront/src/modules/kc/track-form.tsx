"use client"

import { trackOrder, TrackView } from "@lib/data/kc"
import { convertToLocale } from "@lib/util/money"
import { Icon } from "@modules/common/icons/kc-icons"
import { useEffect, useState, useTransition } from "react"

/** `initial`: phone and order number carried over from the thank-you page; the order is looked up straight away. */
export default function TrackForm({ initial }: { initial?: { phone?: string; order?: string } }) {
  const [phone, setPhone] = useState(initial?.phone || "")
  const [no, setNo] = useState(initial?.order || "")
  const [order, setOrder] = useState<TrackView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  // phones: two rows in one inset group (iOS form); desktop: outlined fields in a card
  const input = "h-[50px] w-full bg-transparent text-[16px] outline-none focus-visible:ring-2 focus-visible:ring-blk-leaf small:h-14 small:rounded-2xl small:border-2 small:border-blk-ink small:bg-white small:px-4 small:text-[16px] small:focus:shadow-[0_0_0_4px_rgba(0,135,63,0.25)]"
  const row = "grid grid-cols-[110px_minmax(0,1fr)] items-center gap-2 px-4 text-[16px] small:grid-cols-1 small:items-stretch small:gap-1 small:px-0 small:text-[14px] small:font-bold"
  const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "")
  const current = order ? order.steps.findIndex((s) => !s.done) : -1
  const look = (p: string, n: string) =>
    start(async () => {
      const r = await trackOrder(p, n)
      setOrder(r.order)
      setError(r.error)
    })
  useEffect(() => {
    if (initial?.phone && initial?.order) look(initial.phone, initial.order)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="grid gap-7 small:gap-8 medium:grid-cols-[420px_1fr]">
      <form
        className="self-start small:rounded-[28px] small:border-2 small:border-blk-ink small:bg-white small:p-6 small:shadow-[6px_6px_0_rgb(var(--kc-shadow))]"
        onSubmit={(e) => {
          e.preventDefault()
          look(phone, no)
        }}
      >
        <div className="overflow-hidden rounded-2xl bg-white small:overflow-visible small:rounded-none small:bg-transparent">
          <label className={row}><span>Mobile<span className="hidden small:inline"> number</span></span><input required inputMode="tel" autoComplete="tel-national" placeholder="01XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} className={input} /></label>
          <div className="ml-4 h-px bg-blk-ink/10 small:hidden" />
          <label className={`${row} small:mt-4`}><span>Order<span className="hidden small:inline"> number</span></span><input required inputMode="numeric" placeholder="e.g. 1024" value={no} onChange={(e) => setNo(e.target.value)} className={input} /></label>
        </div>
        <button disabled={pending} className="mt-5 h-[50px] w-full rounded-[14px] bg-blk-green text-[16px] font-semibold text-white transition-all active:opacity-80 disabled:opacity-60 small:h-14 small:rounded-full small:border-2 small:border-blk-ink small:font-black small:hover:-translate-y-0.5 small:hover:bg-blk-ink small:active:opacity-100">
          {pending ? "Checking…" : "Track"}
        </button>
        {error && <p role="alert" className="mt-3 text-[14px] font-semibold text-red-700 motion-safe:animate-kc-wiggle">{error}</p>}
      </form>

      {order ? (
        <div key={order.display_id} className="rounded-2xl bg-white p-4 motion-safe:animate-kc-fade-up small:rounded-[28px] small:border-2 small:border-blk-ink small:p-6">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="text-[24px] font-bold leading-tight small:hidden">Order #{order.display_id}</p>
            <p className="kc-shout hidden text-[44px] leading-none small:block">Order #{order.display_id}</p>
            <p className="text-[16px] font-semibold text-blk-ink/70 small:font-bold small:text-blk-ink">{convertToLocale({ amount: Number(order.total), currency_code: order.currency_code })} · {order.city}</p>
          </div>
          {order.cancelled ? (
            <p className="mt-6 rounded-2xl kc-light bg-red-100 px-4 py-3 font-bold">This order was cancelled. Questions? Call or WhatsApp us.</p>
          ) : (
            <ol className="mt-6 grid gap-0">
              {order.steps.map((s, i) => (
                <li key={s.key} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < order.steps.length - 1 && <span className={`absolute left-[15px] top-8 h-[calc(100%-2rem)] w-1 rounded-full ${order.steps[i + 1].done ? "bg-blk-green" : "bg-blk-ink/10"}`} aria-hidden />}
                  <span className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-blk-ink text-[14px] font-black motion-safe:animate-kc-pop ${s.done ? "bg-blk-green text-white" : i === current ? "bg-blk-lime" : "bg-white"}`} style={{ animationDelay: `${i * 140}ms` }}>
                    {s.done ? <Icon name="check" size={16} /> : i + 1}
                    {i === current && <span className="absolute inset-0 rounded-full bg-blk-lime opacity-60 motion-safe:animate-ping" />}
                  </span>
                  <div>
                    <p className={`text-[16px] font-black ${s.done || i === current ? "" : "text-blk-ink/70"}`}>{s.label}</p>
                    {s.at && <p className="text-[14px] text-blk-ink/70">{fmt(s.at)}</p>}
                  </div>
                </li>
              ))}
            </ol>
          )}
          {order.courier && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-blk-paper px-4 py-3">
              <p className="text-[16px]"><b>{order.courier.name === "pathao" ? "Pathao" : "Steadfast"}</b> · {order.courier.tracking_code} · <span className="text-blk-ink/70">{order.courier.status}</span></p>
              {order.courier.tracking_url && <a href={order.courier.tracking_url} target="_blank" rel="noreferrer" className="rounded-full border-2 border-blk-ink bg-white px-4 py-1.5 text-[14px] font-bold">Courier tracking ↗</a>}
            </div>
          )}
          <ul className="mt-6 flex flex-wrap gap-2">
            {order.items.map((i, n) => (
              <li key={n} className="flex items-center gap-2 rounded-full border-2 border-blk-ink/10 py-1 pl-1 pr-3 text-[14px] font-semibold">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {i.thumbnail && <img src={i.thumbnail} alt="" className="h-8 w-8 rounded-full bg-kc-mint object-contain" />}
                {i.quantity} × {i.title}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="hidden items-center justify-center rounded-[28px] border-2 border-dashed border-blk-ink/25 p-10 text-center medium:flex">
          <div><Icon name="box" size={48} className="mx-auto text-blk-ink/70" /><p className="mt-2 text-[16px] font-bold text-blk-ink/70">Your order timeline will appear here.</p></div>
        </div>
      )}
    </div>
  )
}

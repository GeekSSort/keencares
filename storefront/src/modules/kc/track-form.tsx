"use client"

import { trackOrder, TrackView } from "@lib/data/kc"
import { convertToLocale } from "@lib/util/money"
import { Icon } from "@modules/common/icons/kc-icons"
import { useState, useTransition } from "react"

export default function TrackForm() {
  const [phone, setPhone] = useState("")
  const [no, setNo] = useState("")
  const [order, setOrder] = useState<TrackView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const input = "h-14 w-full rounded-2xl border-2 border-blk-ink bg-white px-4 text-[17px] outline-none focus:shadow-[0_0_0_4px_rgba(0,146,69,0.25)]"
  const fmt = (d: string | null) => (d ? new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "")
  const current = order ? order.steps.findIndex((s) => !s.done) : -1

  return (
    <div className="grid gap-8 medium:grid-cols-[420px_1fr]">
      <form
        className="self-start rounded-[28px] border-2 border-blk-ink bg-white p-6 shadow-[6px_6px_0_rgb(var(--kc-shadow))]"
        onSubmit={(e) => {
          e.preventDefault()
          start(async () => {
            const r = await trackOrder(phone, no)
            setOrder(r.order)
            setError(r.error)
          })
        }}
      >
        <label className="grid gap-1 text-[14px] font-bold">Mobile number<input required inputMode="tel" placeholder="01XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} className={input} /></label>
        <label className="mt-4 grid gap-1 text-[14px] font-bold">Order number<input required inputMode="numeric" placeholder="e.g. 1024" value={no} onChange={(e) => setNo(e.target.value)} className={input} /></label>
        <button disabled={pending} className="mt-5 h-14 w-full rounded-full border-2 border-blk-ink bg-blk-green text-[17px] font-black text-white transition-all hover:-translate-y-0.5 hover:bg-blk-ink disabled:opacity-60">
          {pending ? "Checking…" : "Track"}
        </button>
        {error && <p role="alert" className="mt-3 text-[14px] font-semibold text-red-700 motion-safe:animate-kc-wiggle">{error}</p>}
      </form>

      {order ? (
        <div key={order.display_id} className="rounded-[28px] border-2 border-blk-ink bg-white p-6 motion-safe:animate-kc-fade-up">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <p className="kc-shout text-[44px] leading-none">Order #{order.display_id}</p>
            <p className="text-[15px] font-bold">{convertToLocale({ amount: Number(order.total), currency_code: order.currency_code })} · {order.city}</p>
          </div>
          {order.cancelled ? (
            <p className="mt-6 rounded-2xl bg-blk-rose px-4 py-3 font-bold">This order was cancelled. Questions? Call or WhatsApp us.</p>
          ) : (
            <ol className="mt-6 grid gap-0">
              {order.steps.map((s, i) => (
                <li key={s.key} className="relative flex gap-4 pb-6 last:pb-0">
                  {i < order.steps.length - 1 && <span className={`absolute left-[15px] top-8 h-[calc(100%-2rem)] w-1 rounded-full ${order.steps[i + 1].done ? "bg-blk-green" : "bg-blk-ink/10"}`} aria-hidden />}
                  <span className={`relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-blk-ink text-[13px] font-black motion-safe:animate-kc-pop ${s.done ? "bg-blk-green text-white" : i === current ? "bg-blk-lime" : "bg-white"}`} style={{ animationDelay: `${i * 140}ms` }}>
                    {s.done ? <Icon name="check" size={16} /> : i + 1}
                    {i === current && <span className="absolute inset-0 rounded-full bg-blk-lime opacity-60 motion-safe:animate-ping" />}
                  </span>
                  <div>
                    <p className={`text-[17px] font-black ${s.done || i === current ? "" : "text-blk-ink/40"}`}>{s.label}</p>
                    {s.at && <p className="text-[13px] text-blk-ink/60">{fmt(s.at)}</p>}
                  </div>
                </li>
              ))}
            </ol>
          )}
          {order.courier && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-blk-paper px-4 py-3">
              <p className="text-[15px]"><b>{order.courier.name === "pathao" ? "Pathao" : "Steadfast"}</b> · {order.courier.tracking_code} · <span className="text-blk-ink/60">{order.courier.status}</span></p>
              {order.courier.tracking_url && <a href={order.courier.tracking_url} target="_blank" rel="noreferrer" className="rounded-full border-2 border-blk-ink bg-white px-4 py-1.5 text-[14px] font-bold">Courier tracking ↗</a>}
            </div>
          )}
          <ul className="mt-6 flex flex-wrap gap-2">
            {order.items.map((i, n) => (
              <li key={n} className="flex items-center gap-2 rounded-full border-2 border-blk-ink/10 py-1 pl-1 pr-3 text-[13px] font-semibold">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {i.thumbnail && <img src={i.thumbnail} alt="" className="h-8 w-8 rounded-full bg-kc-mint object-contain" />}
                {i.quantity} × {i.title}
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <div className="hidden items-center justify-center rounded-[28px] border-2 border-dashed border-blk-ink/25 p-10 text-center medium:flex">
          <div><Icon name="box" size={48} className="mx-auto text-blk-ink/60" /><p className="mt-2 text-[17px] font-bold text-blk-ink/60">Your order timeline will appear here.</p></div>
        </div>
      )}
    </div>
  )
}

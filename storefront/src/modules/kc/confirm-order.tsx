"use client"

import { answerConfirmation, ConfirmView } from "@lib/data/kc"
import { convertToLocale } from "@lib/util/money"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import { useState, useTransition } from "react"

/** The page behind the "confirm your order" SMS link. One tap confirms a Cash-on-Delivery order. */
export default function ConfirmOrder({ initial, token }: { initial: ConfirmView; token: string }) {
  const [order, setOrder] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [pending, start] = useTransition()

  const answer = (d: "confirm" | "cancel") =>
    start(async () => {
      const r = await answerConfirmation(order.id, token, d)
      if (r.order) setOrder(r.order)
      setError(r.error)
      setAsking(false)
    })

  const state = order.status === "canceled" ? "cancelled" : order.confirmation
  const bg = state === "confirmed" ? "bg-blk-green text-white" : state === "cancelled" ? "kc-light bg-red-100 text-blk-ink" : "bg-blk-lime text-blk-ink"

  return (
    <section className={`${bg} border-b-2 border-blk-ink transition-colors duration-700`}>
      <div className="content-container flex min-h-[70vh] flex-col items-center justify-center py-16 text-center">
        <div key={state} className="animate-kc-pop">
          {state === "confirmed" ? (
            <svg viewBox="0 0 52 52" className="mx-auto h-24 w-24" aria-hidden>
              <circle cx="26" cy="26" r="24" fill="#BDEB3B" stroke="#10201A" strokeWidth="2" />
              <path d="M15 27l7 7 15-16" fill="none" stroke="#10201A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
                className="[stroke-dasharray:40] [stroke-dashoffset:40] motion-safe:animate-[kc-draw_.6s_.25s_ease-out_forwards] motion-reduce:[stroke-dashoffset:0]" />
            </svg>
          ) : (
            <Icon name={state === "cancelled" ? "x" : "box"} size={64} className="mx-auto" />
          )}
        </div>

        <p className="mt-6 text-[16px] font-bold uppercase tracking-[0.12em] opacity-80">Order #{order.display_id}</p>
        <h1 className="kc-shout mt-2 text-[56px] small:text-[96px]">
          {state === "confirmed" ? "Confirmed!" : state === "cancelled" ? "Cancelled" : "Confirm your order"}
        </h1>
        <p className="kc-bn mt-3 max-w-lg text-[18px] font-medium leading-[1.6] opacity-85">
          {state === "confirmed"
            ? "ধন্যবাদ! আমরা এখনই প্যাক করছি। কুরিয়ারে দিলে SMS-এ ট্র্যাকিং নম্বর পাবেন।"
            : state === "cancelled"
              ? "অর্ডারটি বাতিল হয়েছে। ভুল করে হলে আবার অর্ডার করুন।"
              : "ক্যাশ অন ডেলিভারি অর্ডারটি নিশ্চিত করুন - তাহলেই আমরা পাঠিয়ে দেব।"}
        </p>

        <div className="mt-8 w-full max-w-md rounded-3xl border-2 border-blk-ink bg-white p-5 text-left text-blk-ink shadow-[6px_6px_0_rgb(var(--kc-shadow))]">
          <ul className="space-y-2">
            {order.items.map((i, n) => (
              <li key={n} className="flex items-center gap-3 kc-shelf" style={{ animationDelay: `${n * 60}ms` }}>
                {i.thumbnail && <img src={i.thumbnail} alt="" className="h-12 w-12 rounded-xl bg-kc-mint object-contain" />}
                <span className="flex-1 text-[16px] font-semibold leading-snug">{i.title}</span>
                <span className="text-[14px] font-bold">×{i.quantity}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-center justify-between border-t-2 border-dashed border-blk-ink/20 pt-3">
            <span className="text-[14px] text-blk-ink/70">{order.address}</span>
            <span className="text-[20px] font-black">{convertToLocale({ amount: order.total, currency_code: order.currency_code })}</span>
          </div>
        </div>

        {error && <p role="alert" className="mt-4 rounded-full bg-white px-4 py-2 text-[14px] font-semibold text-red-700">{error}</p>}

        {state === "pending" && !order.shipped && (
          <div className="mt-8 flex w-full max-w-md flex-col gap-3">
            <button onClick={() => answer("confirm")} disabled={pending}
              className="h-14 rounded-full border-2 border-blk-ink bg-blk-green text-[18px] font-black text-white shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-all hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-60">
              {pending ? "…" : "Yes, confirm my order"}
            </button>
            {!asking ? (
              <button onClick={() => setAsking(true)} className="text-[16px] font-semibold underline underline-offset-4 opacity-75 hover:opacity-100">
                I didn&apos;t order this / cancel
              </button>
            ) : (
              <div className="animate-kc-fade-up flex items-center justify-center gap-3">
                <span className="text-[16px] font-semibold">Cancel the order?</span>
                <button onClick={() => answer("cancel")} disabled={pending} className="rounded-full border-2 border-blk-ink kc-light bg-red-100 px-4 py-1.5 text-[14px] font-bold">Yes, cancel</button>
                <button onClick={() => setAsking(false)} className="rounded-full border-2 border-blk-ink bg-white px-4 py-1.5 text-[14px] font-bold">No</button>
              </div>
            )}
          </div>
        )}

        <LocalizedClientLink href="/" className="mt-10 text-[16px] font-bold underline underline-offset-4">Continue shopping →</LocalizedClientLink>
      </div>
    </section>
  )
}

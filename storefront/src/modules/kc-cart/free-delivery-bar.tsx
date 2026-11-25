"use client"

import { useT } from "@lib/i18n/client"
import { convertToLocale } from "@lib/util/money"
import { useFreeDeliveryOver } from "@modules/common/components/free-delivery"
import { Icon } from "@modules/common/icons/kc-icons"
import { useEffect, useState } from "react"

/** "Add ৳250 more for free delivery" with a bar that fills (and a little party when you get there). */
export default function FreeDeliveryBar({ subtotal, currency = "bdt", tone = "light", soft = false }: { subtotal: number; currency?: string; tone?: "light" | "dark"; soft?: boolean }) {
  const t = useT()
  const target = useFreeDeliveryOver()
  const pct = target ? Math.min(100, (subtotal / target) * 100) : 0
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const frame = requestAnimationFrame(() => setShown(pct))
    return () => cancelAnimationFrame(frame)
  }, [pct])
  if (!target) return null
  const done = subtotal >= target
  const left = Math.max(0, target - subtotal)
  return (
    <div className={`rounded-2xl p-3.5 ${soft ? (done ? "bg-blk-lime" : "bg-blk-sage") : `small:border-2 small:border-blk-ink ${done ? "bg-blk-lime" : `bg-white ${tone === "dark" ? "" : "small:bg-blk-paper"}`}`}`} aria-live="polite">
      <p className="flex items-center gap-2 text-[16px] font-semibold text-blk-ink small:text-[14px] small:font-bold">
        <span key={String(done)} className={`inline-flex shrink-0 ${done ? "motion-safe:animate-kc-pop" : ""}`} aria-hidden><Icon name={done ? "check" : "truck"} size={18} /></span>
        {done ? (
          t(<>You&apos;ve unlocked <span className="underline decoration-2 underline-offset-2">free delivery</span>!</>, <>আপনি <span className="underline decoration-2 underline-offset-2">ফ্রি ডেলিভারি</span> পাচ্ছেন!</>)
        ) : (
          t(<>Add <b className="text-blk-leaf">{convertToLocale({ amount: left, currency_code: currency })}</b> more for free delivery</>, <>আর <b className="text-blk-leaf">{convertToLocale({ amount: left, currency_code: currency })}</b> কিনলেই ফ্রি ডেলিভারি</>)
        )}
      </p>
      <div className={`mt-2.5 overflow-hidden rounded-full ${soft ? "h-2.5 bg-white" : "h-1.5 bg-blk-ink/10 small:h-3 small:border-2 small:border-blk-ink small:bg-white"}`} role="progressbar" aria-label={t("Free delivery progress", "ফ্রি ডেলিভারির অগ্রগতি")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
        <div
          className="relative h-full rounded-full bg-blk-green transition-[width] duration-1000 [transition-timing-function:cubic-bezier(.2,.9,.25,1.1)]"
          style={{ width: `${shown}%` }}
        >
          <span className="absolute inset-0 bg-[linear-gradient(110deg,transparent_25%,rgba(255,255,255,.45)_50%,transparent_75%)] bg-[length:200%_100%] motion-safe:animate-[kc-shine_1.8s_linear_infinite]" />
        </div>
      </div>
    </div>
  )
}

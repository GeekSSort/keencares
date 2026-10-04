"use client"

import { useLang, useT } from "@lib/i18n/client"
import { SITE, daysLabel } from "@lib/site"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import { useEffect, useState } from "react"

type Zone = "inside" | "outside"
const CUTOFF_HOUR = 17 // same rule as the product page: orders after 5pm Dhaka time ship the next day

// Current wall-clock time in Dhaka, regardless of where the visitor is.
const dhakaNow = () => new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Dhaka" }))
const pad = (n: number) => String(n).padStart(2, "0")
// Bangla day and month names, Latin digits (like every other number in the shop)
const fmtDay = (d: Date, loc: string) => d.toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short" })
// "Sat 3 - Sun 4 Oct" when both days share a month, otherwise the full range
const fmtRange = (a: Date, b: Date, loc: string) =>
  a.getMonth() === b.getMonth()
    ? `${a.toLocaleDateString(loc, { weekday: "short", day: "numeric" })} - ${fmtDay(b, loc)}`
    : `${fmtDay(a, loc)} - ${fmtDay(b, loc)}`

/** Live "order in … / arrives …" card. Inside/Outside Dhaka toggle changes the date, the fee and the truck's route. */
export default function DeliveryClock({ className = "" }: { className?: string }) {
  const t = useT()
  const lang = useLang()
  const loc = lang === "bn" ? "bn-BD-u-nu-latn" : "en-GB"
  const [zone, setZone] = useState<Zone>("inside")
  const [now, setNow] = useState<Date | null>(null) // null until mounted, so server and client markup match

  useEffect(() => {
    setNow(dhakaNow())
    const id = setInterval(() => setNow(dhakaNow()), 1000)
    return () => clearInterval(id)
  }, [])

  const d = SITE.delivery
  const days = zone === "inside" ? d.insideDays : d.outsideDays
  const fee = zone === "inside" ? d.insideFee : d.outsideFee

  let countdown = "--:--:--"
  let beforeCutoff = true
  let arrives = "…"
  if (now) {
    const cutoff = new Date(now)
    cutoff.setHours(CUTOFF_HOUR, 0, 0, 0)
    beforeCutoff = now < cutoff
    const left = Math.max(0, Math.floor((cutoff.getTime() - now.getTime()) / 1000))
    countdown = `${pad(Math.floor(left / 3600))}:${pad(Math.floor((left % 3600) / 60))}:${pad(left % 60)}`
    const ship = new Date(now)
    if (!beforeCutoff) ship.setDate(ship.getDate() + 1)
    const a = new Date(ship); a.setDate(a.getDate() + days[0])
    const b = new Date(ship); b.setDate(b.getDate() + days[1])
    arrives = days[0] === days[1] ? fmtDay(a, loc) : fmtRange(a, b, loc)
  }

  return (
    <div className={`rounded-[28px] border-2 border-blk-ink bg-white p-4 text-blk-ink shadow-[8px_10px_0_rgba(16,32,26,0.28)] small:p-5 ${className}`}>
      <p className="text-[12px] font-black uppercase tracking-[0.14em] text-blk-leaf">
        {beforeCutoff ? t("Order within", "অর্ডার করুন এর মধ্যে") : t("Order now, ships tomorrow", "এখন অর্ডার করলে কাল পাঠানো হবে")}
      </p>
      <p className="kc-shout mt-1 text-[56px] leading-none tabular-nums small:text-[64px]" aria-live="off">
        {beforeCutoff ? countdown : t("5 PM", "বিকেল 5টা")}
      </p>
      <p className="mt-1 text-[14px] font-semibold text-blk-ink/70">{beforeCutoff ? t("to ship today", "তাহলে আজই পাঠানো হবে") : t("orders after 5 PM leave next morning", "বিকেল 5টার পরের অর্ডার পরদিন সকালে যায়")}</p>

      <div role="radiogroup" aria-label={t("Delivery area", "ডেলিভারির এলাকা")} className="mt-4 grid grid-cols-2 gap-1.5 rounded-full bg-blk-paper p-1">
        {(["inside", "outside"] as const).map((z) => (
          <button
            key={z}
            type="button"
            role="radio"
            aria-checked={zone === z}
            onClick={() => setZone(z)}
            className={`h-10 rounded-full text-[14px] font-bold transition-colors ${zone === z ? "bg-blk-ink text-white" : "text-blk-ink/70 hover:text-blk-ink"}`}
          >
            {z === "inside" ? t("Inside Dhaka", "ঢাকার ভিতরে") : t("Outside Dhaka", "ঢাকার বাইরে")}
          </button>
        ))}
      </div>

      {/* the route: shop → you; the truck parks closer or further depending on the area */}
      <div className="relative mt-5 h-10" aria-hidden>
        <span className="absolute inset-x-3 top-1/2 h-0 -translate-y-1/2 border-t-2 border-dashed border-blk-ink/30" />
        <span className="absolute left-0 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime"><Icon name="pin" size={14} /></span>
        <span className="absolute right-0 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-green text-white"><Icon name="pin" size={14} /></span>
        <span
          className="absolute top-1/2 flex h-9 w-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-ink text-white motion-safe:transition-[left] motion-safe:duration-700 motion-safe:[transition-timing-function:cubic-bezier(0.16,1,0.3,1)]"
          style={{ left: zone === "inside" ? "34%" : "70%" }}
        >
          <Icon name="truck" size={18} />
        </span>
      </div>

      <dl className="mt-2 grid grid-cols-2 gap-3">
        <div>
          <dt className="text-[12px] font-bold uppercase tracking-wide text-blk-ink/70">{t("Arrives", "পৌঁছাবে")}</dt>
          <dd className="whitespace-nowrap text-[16px] font-black leading-tight small:text-[16px]">{arrives}</dd>
          <dd className="mt-0.5 text-[14px] font-semibold text-blk-ink/70">{daysLabel(days, lang)}</dd>
        </div>
        <div className="text-right">
          <dt className="text-[12px] font-bold uppercase tracking-wide text-blk-ink/70">{t("Delivery", "ডেলিভারি")}</dt>
          <dd className="text-[16px] font-black leading-tight">৳{fee}</dd>
          <dd className="mt-0.5 text-[14px] font-semibold text-blk-ink/70">{t("per order", "প্রতি অর্ডারে")}</dd>
        </div>
      </dl>
      {d.freeOver > 0 && (
        <p className="mt-3 rounded-full bg-blk-lime px-3 py-1.5 text-center text-[14px] font-black">{t(`Free delivery over ৳${d.freeOver.toLocaleString("en-IN")}`, `৳${d.freeOver.toLocaleString("en-IN")}-এর বেশি কিনলে ফ্রি ডেলিভারি`)}</p>
      )}
      <LocalizedClientLink href="/track" className="mt-3 flex h-11 items-center justify-between rounded-full border-2 border-blk-ink px-4 text-[14px] font-black transition-colors hover:bg-blk-ink hover:text-white">
        {t("Already ordered? Track it", "অর্ডার করেছেন? ট্র্যাক করুন")} <span aria-hidden>→</span>
      </LocalizedClientLink>
    </div>
  )
}

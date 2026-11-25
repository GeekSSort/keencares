"use client"

import { ContactInput, sendContactMessage } from "@lib/data/kc"
import { pillClass } from "@modules/common/components/pill"
import { useT } from "@lib/i18n/client"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, IconName } from "@modules/common/icons/kc-icons"
import { useState, useTransition } from "react"

const TOPICS: { id: ContactInput["topic"]; en: string; bn: string; icon: IconName }[] = [
  { id: "order", en: "My order", bn: "আমার অর্ডার", icon: "box" },
  { id: "delivery", en: "Delivery", bn: "ডেলিভারি", icon: "truck" },
  { id: "product", en: "A product", bn: "কোনো পণ্য", icon: "pill" },
  { id: "refund", en: "Return / refund", bn: "রিটার্ন / রিফান্ড", icon: "return" },
  { id: "other", en: "Something else", bn: "অন্য কিছু", icon: "chat" },
]

// phones: borderless filled iOS fields; desktop: outlined
const field =
  "w-full rounded-xl bg-blk-paper px-4 text-[16px] outline-none small:rounded-2xl small:border-2 small:border-blk-ink small:bg-white transition-shadow focus:shadow-[0_0_0_4px_rgba(0,135,63,0.25)]"
const input = `${field} h-[50px] small:h-[52px]`

export default function ContactForm({ phoneDisplay, phone }: { phoneDisplay: string; phone: string }) {
  const t = useT()
  const [topic, setTopic] = useState<ContactInput["topic"]>("order")
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<{ number: string; reply_hours: number } | null>(null)
  const [pending, start] = useTransition()

  if (done) {
    return (
      <div className="rounded-[28px] border-2 border-blk-ink bg-blk-lime p-6 text-center shadow-[6px_6px_0_rgb(var(--kc-shadow))] motion-safe:animate-kc-pop small:p-10" role="status">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-2 border-blk-ink bg-white">
          <Icon name="send" size={30} />
        </span>
        <p className="kc-shout mt-3 text-[36px] leading-none small:text-[56px]">{t("Message sent", "মেসেজ পাঠানো হয়েছে")}</p>
        <p className="mt-3 text-[16px] font-medium">
          {t("Your ticket number is", "আপনার টিকিট নম্বর")} <b className="whitespace-nowrap rounded-lg bg-white px-2 py-0.5 font-mono">{done.number}</b>
        </p>
        <p className="mt-2 text-[16px]">{t(`We've sent it to you by SMS. A real person will reply within ${done.reply_hours} hours - usually much sooner.`, `নম্বরটি SMS-এ পাঠিয়েছি। ${done.reply_hours} ঘণ্টার মধ্যে আমাদের একজন উত্তর দেবেন, সাধারণত আরও আগে।`)}</p>
        <button type="button" onClick={() => setDone(null)} className={pillClass({ variant: "white", size: "btn", className: "mt-6 text-[16px] transition-transform active:scale-95" })}>
          {t("Send another message", "আরেকটি মেসেজ পাঠান")}
        </button>
      </div>
    )
  }

  return (
    <form
      className="grid grid-cols-[minmax(0,1fr)] gap-5 small:gap-4 small:rounded-[28px] small:border-2 small:border-blk-ink small:bg-white small:p-7 small:shadow-[6px_6px_0_rgb(var(--kc-shadow))]"
      onSubmit={(e) => {
        e.preventDefault()
        const f = new FormData(e.currentTarget)
        const v = (k: string) => String(f.get(k) || "").trim()
        setError(null)
        start(async () => {
          const r = await sendContactMessage({
            name: v("name"),
            phone: v("phone"),
            email: v("email") || undefined,
            order_number: v("order_number") || undefined,
            topic,
            message: v("message"),
            website: v("website") || undefined,
          })
          if (r.ticket) setDone(r.ticket)
          else setError(r.error)
        })
      }}
    >
      <div>
        <h2 className="kc-shout text-[32px] leading-[0.95] small:hidden">{t("Send us a message", "আমাদের লিখুন")}</h2>
        <p className="kc-shout hidden text-[36px] leading-none small:block small:text-[40px]">{t("Send us a message", "আমাদের লিখুন")}</p>
        <p className="mt-1 text-[16px] text-blk-ink/70 small:text-blk-ink/70">{t("We reply within 72 hours, by phone or SMS. In a hurry? Call", "72 ঘণ্টার মধ্যে ফোনে বা SMS-এ উত্তর দিই। তাড়া আছে? কল করুন")} <a href={`tel:${phone}`} className="font-bold text-blk-leaf underline underline-offset-2">{phoneDisplay}</a>{t(".", "।")}</p>
      </div>

      <fieldset className="min-w-0">
        <legend className="mb-2 text-[14px] font-semibold text-blk-ink/70 small:font-bold small:text-blk-ink">{t("What is it about?", "কী বিষয়ে?")}</legend>
        <div className="relative -mx-4 flex gap-2 overflow-x-auto px-4 no-scrollbar small:mx-0 small:flex-wrap small:overflow-visible small:px-0">
          {TOPICS.map((o) => (
            <label key={o.id} className="shrink-0 cursor-pointer">
              <input type="radio" name="topic" value={o.id} checked={topic === o.id} onChange={() => setTopic(o.id)} className="peer sr-only" />
              <span className="flex h-11 items-center gap-1.5 rounded-full border-2 border-blk-ink/20 px-4 text-[14px] font-bold transition-all peer-checked:border-blk-ink peer-checked:bg-blk-lime peer-checked:text-[#0E281A] peer-checked:shadow-[2px_2px_0_rgb(var(--kc-shadow))] peer-focus-visible:ring-4 peer-focus-visible:ring-blk-green/30 active:scale-95">
                <Icon name={o.icon} size={16} />
                {t(o.en, o.bn)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-4 xsmall:grid-cols-2">
        <label className="grid gap-1.5 text-[14px] font-semibold small:gap-1 small:font-bold">{t("Your name", "আপনার নাম")}<input name="name" required minLength={2} maxLength={80} autoComplete="name" className={input} /></label>
        <label className="grid gap-1.5 text-[14px] font-semibold small:gap-1 small:font-bold">{t("Mobile number", "মোবাইল নম্বর")}<input name="phone" required inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" className={input} /></label>
        <label className="grid gap-1.5 text-[14px] font-semibold small:gap-1 small:font-bold"><span>{t("E-mail", "ই-মেইল")} <span className="font-medium text-blk-ink/70">{t("(optional)", "(না দিলেও চলবে)")}</span></span><input name="email" type="email" autoComplete="email" className={input} /></label>
        <label className="grid gap-1.5 text-[14px] font-semibold small:gap-1 small:font-bold">
          <span>{t("Order number", "অর্ডার নম্বর")} <span className="font-medium text-blk-ink/70">{topic === "order" || topic === "delivery" || topic === "refund" ? t("(helps us find it)", "(দিলে খুঁজে পেতে সুবিধা হয়)") : t("(optional)", "(না দিলেও চলবে)")}</span></span>
          <input name="order_number" inputMode="numeric" placeholder={t("e.g. 1042", "যেমন 1042")} maxLength={30} className={input} />
        </label>
      </div>
      <label className="grid gap-1.5 text-[14px] font-semibold small:gap-1 small:font-bold">
        {t("Message", "মেসেজ")}
        <textarea name="message" required minLength={10} maxLength={3000} rows={5} placeholder={t("Tell us what happened or what you need…", "কী হয়েছে বা কী দরকার, লিখুন…")} className={`${field} py-3 leading-relaxed`} />
      </label>
      {/* honeypot */}
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden className="absolute -left-[9999px] h-0 w-0 opacity-0" />

      {error && <p role="alert" className="rounded-xl kc-light bg-red-100 small:rounded-2xl small:border-2 small:border-blk-ink px-4 py-3 text-[16px] font-semibold motion-safe:animate-kc-wiggle">{error}</p>}

      <button
        type="submit"
        disabled={pending}
        className="h-[50px] rounded-[14px] bg-blk-green text-[16px] font-semibold text-white transition-all active:opacity-80 disabled:opacity-60 small:h-14 small:rounded-full small:border-2 small:border-blk-ink small:font-black small:shadow-[4px_4px_0_rgb(var(--kc-shadow))] small:hover:-translate-y-0.5 small:active:translate-y-0.5 small:active:opacity-100 small:active:shadow-none"
      >
        {pending ? t("Sending…", "পাঠানো হচ্ছে…") : t("Send message →", "মেসেজ পাঠান →")}
      </button>
      <p className="text-[14px] text-blk-ink/70">{t("We only use your details to answer this message. See our", "আপনার তথ্য শুধু এই মেসেজের উত্তর দিতে ব্যবহার করি। দেখুন আমাদের")} <LocalizedClientLink href="/privacy" className="underline">{t("privacy policy", "প্রাইভেসি পলিসি")}</LocalizedClientLink>{t(".", "।")}</p>
    </form>
  )
}

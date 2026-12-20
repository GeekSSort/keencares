"use client"

import { useEffect, useState } from "react"
import { useT } from "@lib/i18n/client"
import { consent, saveConsent } from "@lib/tracking/consent"
import { pillClass } from "@modules/common/components/pill"
import NativeDialog from "@modules/common/components/native-dialog"

/**
 * The cookie notice (plan 6.2): shown once, only while ad or analytics tags are switched on, in the page's language. In Bangladesh the
 * practice is notice and opt-out, so measuring is on until the visitor says otherwise; "Manage" lets them turn analytics or marketing off.
 * The footer's "Cookie settings" opens the same choices again (`kc:consent-open`). Never shown inside a frame (Umami's heatmap view).
 */
export default function ConsentBanner({ show }: { show: boolean }) {
  const t = useT()
  const [bar, setBar] = useState(false)
  const [open, setOpen] = useState(false)
  const [choice, setChoice] = useState({ analytics: true, marketing: true })

  useEffect(() => {
    const c = consent()
    setChoice({ analytics: c.analytics, marketing: c.marketing })
    if (show && !c.chosen && window.self === window.top) setBar(true)
    const reopen = () => { const n = consent(); setChoice({ analytics: n.analytics, marketing: n.marketing }); setOpen(true) }
    window.addEventListener("kc:consent-open", reopen)
    return () => window.removeEventListener("kc:consent-open", reopen)
  }, [show])

  const done = (c: { analytics: boolean; marketing: boolean }) => {
    saveConsent(c)
    setBar(false)
    setOpen(false)
  }

  return (
    <>
      {bar && !open && (
        <div
          role="region"
          aria-label={t("Cookies", "কুকি")}
          data-testid="consent-banner"
          className="fixed inset-x-3 bottom-[calc(var(--kc-tab)+env(safe-area-inset-bottom)+8px)] z-40 mx-auto flex max-w-[640px] flex-wrap items-center gap-3 rounded-[20px] bg-white p-4 text-[14px] leading-snug text-blk-ink shadow-[0_8px_30px_rgba(14,40,26,0.18)] small:bottom-4 motion-safe:animate-kc-pop"
        >
          <p className="min-w-0 flex-1 basis-[260px]">
            {t(
              "We use cookies to count visits and to measure our ads, so we can improve the shop. You can change this any time.",
              "সাইটের ভিজিট গুনতে ও বিজ্ঞাপনের ফল মাপতে আমরা কুকি ব্যবহার করি, যাতে শপটি আরও ভালো করা যায়। যেকোনো সময় বদলাতে পারবেন।"
            )}
          </p>
          <div className="flex gap-2">
            <button type="button" className={pillClass({ variant: "outline", size: "btn-sm" })} onClick={() => setOpen(true)} data-testid="consent-manage">
              {t("Manage", "বেছে নিন")}
            </button>
            <button type="button" className={pillClass({ variant: "dark", size: "btn-sm" })} onClick={() => done({ analytics: true, marketing: true })} data-testid="consent-ok">
              {t("OK", "ঠিক আছে")}
            </button>
          </div>
        </div>
      )}
      {open && (
        <NativeDialog onClose={() => setOpen(false)} aria-labelledby="consent-title" data-testid="consent-dialog" className="mx-auto my-auto h-fit w-[calc(100%-32px)] max-w-[460px] rounded-[28px] bg-white p-7 text-blk-ink open:block motion-safe:animate-kc-pop">
          <h2 id="consent-title" className="kc-shout text-[28px] leading-none">{t("Cookie settings", "কুকি সেটিংস")}</h2>
          <p className="mt-3 text-[14px] text-blk-ink/70">{t("Needed cookies (your bag, sign-in, language) are always on.", "দরকারি কুকি (ব্যাগ, সাইন-ইন, ভাষা) সবসময় চালু থাকে।")}</p>
          {(
            [
              ["analytics", t("Statistics", "পরিসংখ্যান"), t("Google Analytics and Microsoft Clarity: which pages people use, so we can fix what is hard.", "গুগল অ্যানালিটিক্স ও মাইক্রোসফট ক্লারিটি: কোন পেজ বেশি ব্যবহার হয়, যাতে কঠিন জায়গাগুলো ঠিক করা যায়।")],
              ["marketing", t("Ads", "বিজ্ঞাপন"), t("Facebook and Google: which ads bring orders, and showing you our products there.", "ফেসবুক ও গুগল: কোন বিজ্ঞাপন থেকে অর্ডার আসে, আর সেখানে আমাদের পণ্য দেখানো।")],
            ] as const
          ).map(([key, title, text]) => (
            <label key={key} className="mt-5 flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                className="mt-1 h-5 w-5 accent-[#00873F]"
                checked={choice[key]}
                onChange={(e) => setChoice((c) => ({ ...c, [key]: e.target.checked }))}
                data-testid={`consent-${key}`}
              />
              <span>
                <span className="block font-bold">{title}</span>
                <span className="block text-[14px] text-blk-ink/70">{text}</span>
              </span>
            </label>
          ))}
          <div className="mt-7 flex justify-end gap-2">
            <button type="button" className={pillClass({ variant: "outline", size: "btn-sm" })} onClick={() => done({ analytics: false, marketing: false })}>
              {t("Only needed", "শুধু দরকারি")}
            </button>
            <button type="button" className={pillClass({ variant: "dark", size: "btn-sm" })} onClick={() => done(choice)} data-testid="consent-save">
              {t("Save", "সেভ করুন")}
            </button>
          </div>
        </NativeDialog>
      )}
    </>
  )
}

/** The footer's way back to the choices. */
export function CookieSettingsLink({ className, label }: { className?: string; label: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event("kc:consent-open"))} data-testid="cookie-settings">
      {label}
    </button>
  )
}

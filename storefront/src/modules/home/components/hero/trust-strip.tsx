"use client"

import { useT } from "@lib/i18n/client"
import { Icon, IconName } from "@modules/common/icons/kc-icons"

/** The four promises under the hero (original, expiry, cash on delivery, returns). */
export default function TrustStrip() {
  const t = useT()
  const TRUST: { icon: IconName; t: string; s: string }[] = [
    { icon: "shield", t: t("100% original", "100% অরিজিনাল"), s: t("authorised importers only", "শুধু অনুমোদিত আমদানিকারক") },
    { icon: "calendar", t: t("Fresh expiry", "মেয়াদ দেখে দেওয়া"), s: t("batch & date on every page", "প্রতি পেজে ব্যাচ ও তারিখ") },
    { icon: "cash", t: t("Cash on delivery", "ক্যাশ অন ডেলিভারি"), s: t("all 64 districts", "64 জেলাতেই") },
    { icon: "return", t: t("Easy returns", "সহজ রিটার্ন"), s: t("damaged? replaced free", "নষ্ট হলে ফ্রি বদল") },
  ]
  return (
    <div className="mx-auto mt-4 w-full max-w-[1440px] px-6 small:mt-3">
      <ul className="grid grid-cols-2 gap-x-4 gap-y-3 border-y-2 border-blk-ink py-4 small:py-3 medium:flex medium:items-center medium:justify-between">
        {TRUST.map((x) => (
          <li key={x.t} className="flex items-start gap-2.5 medium:items-center">
            <Icon name={x.icon} size={22} className="mt-0.5 shrink-0 text-blk-leaf medium:mt-0" />
            <p className="text-[14px] leading-snug small:text-[16px]">
              <b className="font-black">{x.t}</b> <span className="text-blk-ink/70">· {x.s}</span>
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}

"use client"

import { useT } from "@lib/i18n/client"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { softCardClass } from "@modules/common/components/soft-card"
import Image from "next/image"
import type { BundleTileData } from "./types"

/** The best bundle saving, as a lime card that links to /bundles. */
export default function BundleTile({ bundle, className = "" }: { bundle: BundleTileData; className?: string }) {
  const t = useT()
  return (
    <LocalizedClientLink href="/bundles" className={softCardClass("lime", `flex-col ${className}`)}>
      <h2 className="kc-shout relative text-[36px] leading-[0.9] small:text-[40px]">
        {t(`Save ${bundle.percent}%`, `${bundle.percent}% সাশ্রয়`)}
      </h2>
      <p className="relative mt-1 line-clamp-1 text-[16px] font-semibold text-blk-ink/80">{t(`when you buy the ${bundle.title} bundle`, `${bundle.title} কম্বো কিনলে`)}</p>

      <div className="relative my-2 flex flex-1 items-center -space-x-4">
        {bundle.images.map((src, n) => (
          <span
            key={src}
            className="relative aspect-square w-[24%] max-w-[72px] rounded-full bg-white shadow-[0_6px_16px_rgba(14,40,26,0.18)] transition-transform duration-500 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-2"
            style={{ transitionDelay: `${n * 70}ms`, zIndex: 3 - n, rotate: `${(n - 1) * 6}deg` }}
          >
            <Image src={src} alt="" fill sizes="110px" className="rounded-full object-contain p-[18%] mix-blend-multiply" />
          </span>
        ))}
        {bundle.images.length > 1 && (
          <span className="relative z-10 ml-3 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-blk-deep text-[24px] font-black text-white" aria-hidden>+</span>
        )}
      </div>

      <div className="relative flex items-end justify-between gap-3">
        <p className="text-[14px]">
          <b className="text-[24px]">{bundle.total}</b> <span className="text-blk-ink/55 line-through">{bundle.original}</span>
        </p>
        <span className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-blk-deep px-4 text-[14px] font-black text-white transition-transform duration-300 group-hover:translate-x-1">
          {bundle.count > 1 ? t(`${bundle.count} bundles`, `${bundle.count}টি কম্বো`) : t("See bundle", "কম্বো দেখুন")} <span aria-hidden>→</span>
        </span>
      </div>
    </LocalizedClientLink>
  )
}

"use client"

import { useT } from "@lib/i18n/client"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Pill from "@modules/common/components/pill"
import RatingLine from "@modules/common/components/rating-line"
import SoftCard from "@modules/common/components/soft-card"
import QuickAdd from "@modules/products/components/quick-add"
import Image from "next/image"
import type { DealTileData } from "./types"

/** Today's top deal: photo, rating, discount badge, price and an Add button. */
export default function DealTile({ deal, className = "" }: { deal: DealTileData; className?: string }) {
  const t = useT()
  return (
    <SoftCard tone="sage" aria-label={t("Today's top deal", "আজকের সেরা অফার")} className={`items-center ugap-[40] ${className}`} data-product-card>
      <LocalizedClientLink href={`/products/${deal.handle}`} aria-label={deal.title} className="relative shrink-0 bg-white uh-[160] uw-[174] urd-[28]">
        <Image src={deal.thumbnail} alt={deal.title} fill sizes="174px" className="object-contain p-4 mix-blend-multiply transition-transform duration-500 group-hover:scale-105" />
      </LocalizedClientLink>

      <div className="flex min-w-0 flex-1 flex-col self-stretch">
        <div className="flex items-start justify-between gap-3">
          <RatingLine rating={deal.rating} />
          <Pill size="md" className="shrink-0 tabular-nums">
            {t(`${deal.percent}% OFF`, `${deal.percent}% ছাড়`)}
          </Pill>
        </div>

        <LocalizedClientLink href={`/products/${deal.handle}`} className="mt-1 fs-[22] font-bold leading-snug">
          {deal.title}
        </LocalizedClientLink>

        <div className="mt-auto flex items-end justify-between gap-3 pt-2">
          <p className="flex flex-wrap items-baseline gap-x-3">
            <span className="fs-[40] font-extrabold leading-none">{deal.price}</span>
            <span className="fs-[26] font-medium text-blk-ink/70 line-through">{deal.original}</span>
          </p>
          {deal.variantId ? (
            <span data-track-item={deal.track}><QuickAdd variantId={deal.variantId} title={deal.title} size="lg" /></span>
          ) : (
            <LocalizedClientLink href={`/products/${deal.handle}`} className="inline-flex items-center rounded-full bg-blk-ink font-semibold text-white uh-[46] upx-[32] fs-[20]">
              {t("View deal →", "অফার দেখুন →")}
            </LocalizedClientLink>
          )}
        </div>
      </div>
    </SoftCard>
  )
}

"use client"

import { useT } from "@lib/i18n/client"

/** "★ 4.8 (142 reviews)", or "☆ No reviews yet" when there are none (never a made-up rating). */
export default function RatingLine({ rating, className = "" }: { rating?: { average: number; count: number } | null; className?: string }) {
  const t = useT()
  if (rating && rating.count > 0) {
    return (
      <p className={`flex items-center gap-1.5 text-[16px] medium:text-[18px] ${className}`}>
        <span aria-hidden className="text-amber-600">★</span>
        <span className="font-medium text-amber-600">{rating.average.toFixed(1)}</span>
        <span className="text-blk-ink/50">({t(`${rating.count} reviews`, `${rating.count}টি রিভিউ`)})</span>
      </p>
    )
  }
  return (
    <p className={`flex items-center gap-1.5 text-[16px] text-blk-ink/50 medium:text-[18px] ${className}`}>
      <span aria-hidden>☆</span>
      <span>{t("No reviews yet", "এখনও কোনো রিভিউ নেই")}</span>
    </p>
  )
}

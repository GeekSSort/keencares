"use client"

import { useT } from "@lib/i18n/client"

/** Star rating with partial fill (e.g. 4.3 fills 4 and a third of the fifth star). */
/** `flat` draws plain gold stars with no outline (the product page); the default is the shop's outlined lime star. */
export default function Stars({ value, size = 16, className = "", fill = "#E0FA58", flat = false }: { value: number; size?: number; className?: string; fill?: string; flat?: boolean }) {
  const t = useT()
  const pct = Math.max(0, Math.min(100, (value / 5) * 100))
  const row = (fill: string) => (
    <span className="flex" aria-hidden>
      {[0, 1, 2, 3, 4].map((i) => (
        <svg key={i} width={size} height={size} viewBox="0 0 20 20" className="shrink-0">
          <path fill={fill} stroke={flat ? "none" : "#0E281A"} strokeWidth="1.2" strokeLinejoin="round"
            d="M10 1.8l2.5 5.2 5.7.8-4.1 4 1 5.6L10 14.8l-5.1 2.6 1-5.6-4.1-4 5.7-.8z" />
        </svg>
      ))}
    </span>
  )
  return (
    <span className={`relative inline-flex ${className}`} role="img" aria-label={t(`${value} out of 5 stars`, `৫-এ ${value} স্টার`)}>
      {row(flat ? "rgba(14,40,26,0.16)" : "#FFFFFF")}
      <span className="absolute inset-y-0 left-0 overflow-hidden" style={{ width: `${pct}%` }}>
        {row(fill)}
      </span>
    </span>
  )
}

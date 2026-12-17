"use client"

import { useT } from "@lib/i18n/client"
import type { PendingLine } from "@lib/util/bag-store"

/**
 * Products still on their way into the bag (`usePendingAdds`), drawn as bag rows with "Adding to your bag..." where the price and stepper go.
 * An add takes 2 to 3 seconds on the live shop; a shopper who taps Bag straight after Add sees the product at once instead of a spinner where
 * it should be. `above`: real lines follow, so draw the same dividing line under the last one.
 */
export default function PendingLines({ lines, above = false }: { lines: PendingLine[]; above?: boolean }) {
  const t = useT()
  if (!lines.length) return null
  return (
    <ul
      className={`divide-y divide-blk-ink/10 small:divide-y-2 small:divide-dashed ${above ? "border-b border-blk-ink/10 small:border-b-2 small:border-dashed" : ""}`}
      aria-busy="true"
      data-testid="pending-lines"
    >
      {lines.map((l) => (
        <li key={l.key} className="flex gap-3 py-3 small:py-4" data-testid="pending-line">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border-2 border-blk-ink bg-blk-photo small:h-24 small:w-24 small:rounded-2xl">
            {/* the card's own picture, already in the browser's cache: a plain img, no new request through the image optimiser */}
            {l.thumbnail && <img src={l.thumbnail} alt="" className="h-full w-full object-contain p-1.5 small:mix-blend-multiply" />}
          </div>
          <div className="flex min-w-0 flex-1 flex-col">
            <p className="text-[16px] font-semibold leading-snug text-blk-ink">
              <span className="line-clamp-2">{l.title}</span>
            </p>
            <p role="status" className="mt-auto flex items-center gap-2 pt-2 text-[14px] font-semibold text-blk-ink/70">
              <span className="h-4 w-4 shrink-0 rounded-full border-2 border-blk-ink/25 border-t-blk-ink motion-safe:animate-spin" aria-hidden />
              {t("Adding to your bag…", "ব্যাগে যোগ হচ্ছে…")}
              {l.quantity > 1 && <span className="text-blk-ink">× {l.quantity}</span>}
            </p>
          </div>
        </li>
      ))}
    </ul>
  )
}

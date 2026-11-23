import { getT } from "@lib/i18n/server"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"

const block = "animate-pulse rounded-2xl bg-blk-ink/10"

/**
 * What a tapped link shows while its page is being made on the server. Having a `loading.tsx` also lets Next prefetch these dynamic
 * routes down to this boundary while the link is on screen or hovered, so the tap is answered at once (without one, nothing of a
 * dynamic page is prefetched). The shapes only hint at the page; they carry no data.
 */

/** A list page (all products, a category, the blog): a title, then the grid. */
export async function SkeletonListPage() {
  const t = await getT()
  return (
    <div className="content-container py-6 small:py-10" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{t("Loading…", "লোড হচ্ছে…")}</span>
      <div className={`${block} mb-6 h-10 w-56 small:h-14 small:w-80`} />
      <SkeletonProductGrid numberOfProducts={12} />
    </div>
  )
}

/** A product page: the photo beside the name, price and a buy button. */
export async function SkeletonProductPage() {
  const t = await getT()
  return (
    <div className="content-container grid gap-6 py-6 small:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] small:gap-10 small:py-10" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{t("Loading…", "লোড হচ্ছে…")}</span>
      <div className={`${block} aspect-square rounded-[28px]`} />
      <div className="grid content-start gap-4">
        <div className={`${block} h-6 w-24`} />
        <div className={`${block} h-12 w-4/5`} />
        <div className={`${block} h-8 w-1/3`} />
        <div className={`${block} h-24 w-full`} />
        <div className={`${block} h-14 w-full rounded-full`} />
      </div>
    </div>
  )
}

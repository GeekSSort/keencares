import LoadingText from "@modules/skeletons/components/loading-text"
import SkeletonProductGrid from "@modules/skeletons/templates/skeleton-product-grid"

const block = "kc-shimmer rounded-2xl"

/**
 * What a tapped link shows while its page is being made on the server. Having a `loading.tsx` also lets Next prefetch these dynamic
 * routes down to this boundary while the link is on screen or hovered, so the tap is answered at once (without one, nothing of a
 * dynamic page is prefetched). The shapes only hint at the page; they carry no data.
 *
 * Never make these `async` or let them read cookies: a fallback that has to wait for the server arrives late, and until it does there is
 * neither the old page nor the new one on screen (seen on the live shop, 28 Nov 2026). `instant.check.mts` holds this.
 */

/**
 * Both skeletons are at least one screen tall on purpose. The footer sits right under whatever the page has drawn, so a short skeleton put the
 * footer in the middle of the screen, and when the real page (thousands of pixels tall) arrived the footer was pushed out of view: a layout shift
 * of 0.09 to 0.27 on every product page (measured on the live shop and reproduced locally). With the footer below the fold while loading, nothing
 * visible moves.
 */

/** A list page (all products, a category, the blog): a title, then the grid. */
export function SkeletonListPage() {
  return (
    <div className="content-container min-h-[100dvh] py-6 small:py-10" role="status" aria-live="polite" aria-busy="true">
      <LoadingText />
      <div className={`${block} mb-6 h-10 w-56 small:h-14 small:w-80`} />
      <SkeletonProductGrid numberOfProducts={12} />
    </div>
  )
}

/** A product page: the photo beside the name, price and a buy button. */
export function SkeletonProductPage() {
  return (
    <div className="content-container grid min-h-[100dvh] content-start gap-6 py-6 small:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] small:gap-10 small:py-10" role="status" aria-live="polite" aria-busy="true">
      <LoadingText />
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

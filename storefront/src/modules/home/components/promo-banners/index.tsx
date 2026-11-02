import { PromoBanner } from "@lib/data/kc"
import { getT } from "@lib/i18n/server"
import Carousel from "@modules/common/components/carousel"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const COLS = { 2: "small:grid-cols-2", 3: "small:grid-cols-3", 4: "small:grid-cols-4", 6: "small:grid-cols-6" } as const

/**
 * Promotional banners set up in Admin > Banners.
 * - `row` (default): one banner is a plain image; several become a swipeable, auto-advancing row. Images keep their own shape
 *   (never cropped), so banners in one slot should share a ratio.
 * - `strip`: a thin full-width image, up to two stacked.
 * - `grid`: a headed grid of equal tiles (`cols` across on a computer, `phone` across on a phone; `scroll` makes it a swipeable row on
 *   a phone). Tiles are `square` or `poster` (1200x520) and are cropped to fit.
 * Renders nothing when no banner is live for this spot.
 */
export default async function PromoBanners({
  banners,
  layout = "row",
  cols = 4,
  phone = 2,
  tile = "square",
  scroll = false,
  title,
}: {
  banners: PromoBanner[]
  layout?: "row" | "strip" | "grid"
  cols?: 2 | 3 | 4 | 6
  phone?: 1 | 2
  tile?: "square" | "poster"
  scroll?: boolean
  title?: string
}) {
  if (!banners.length) return null
  const offers = (await getT())("Offers", "অফার")
  const wrap = (b: PromoBanner, className: string, child: React.ReactNode) =>
    !b.link ? (
      <span className={className}>{child}</span>
    ) : /^https?:\/\//.test(b.link) ? (
      <a href={b.link} target="_blank" rel="noreferrer" className={className}>{child}</a>
    ) : (
      <LocalizedClientLink href={b.link.startsWith("/") ? b.link : `/${b.link}`} className={className}>{child}</LocalizedClientLink>
    )

  if (layout === "strip") {
    return (
      <section aria-label={offers} className="content-container flex flex-col gap-3 py-3 small:py-5">
        {banners.slice(0, 2).map((b) => (
          <div key={b.id}>
            {wrap(
              b,
              "block overflow-hidden rounded-2xl small:rounded-[28px]",
              // eslint-disable-next-line @next/next/no-img-element -- uploaded to any host
              <img src={b.image} alt={b.title} loading="lazy" draggable={false} className="h-auto w-full" />
            )}
          </div>
        ))}
      </section>
    )
  }

  if (layout === "grid") {
    const frame = `block overflow-hidden rounded-2xl border-2 border-blk-ink bg-blk-paper small:rounded-[28px] ${tile === "square" ? "aspect-square" : "aspect-[1200/520]"}`
    return (
      <section aria-label={title || offers} className="content-container py-5 small:py-8">
        {title && <h2 className="kc-shout mb-4 text-[32px] leading-none small:mb-6 small:text-[44px]">{title}</h2>}
        <ul
          className={
            scroll
              ? `-mx-4 flex scroll-px-4 snap-x gap-3 overflow-x-auto px-4 no-scrollbar xsmall:-mx-6 xsmall:scroll-px-6 xsmall:px-6 small:mx-0 small:grid small:gap-5 small:overflow-visible small:px-0 ${COLS[cols]}`
              : `grid gap-3 small:gap-5 ${phone === 1 ? "grid-cols-1" : "grid-cols-2"} ${COLS[cols]}`
          }
        >
          {banners.map((b) => (
            <li key={b.id} className={scroll ? `${tile === "poster" ? "w-[82%]" : "w-[44%]"} shrink-0 snap-start small:w-auto` : undefined}>
              {wrap(
                b,
                frame,
                // eslint-disable-next-line @next/next/no-img-element -- uploaded to any host
                <img src={b.image} alt={b.title} loading="lazy" draggable={false} className="h-full w-full object-cover" />
              )}
              {/* a visible label, so it is clear where the tile leads (Baymard) */}
              <span className="mt-2 block truncate text-[14px] font-bold small:text-[16px]">{b.title}</span>
            </li>
          ))}
        </ul>
      </section>
    )
  }

  const frame = "block overflow-hidden rounded-2xl border-2 border-blk-ink bg-blk-paper small:rounded-[28px]"
  const picture = (b: PromoBanner) => (
    <picture>
      {b.image_mobile && <source media="(max-width: 1023px)" srcSet={b.image_mobile} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- art-directed <picture>, uploaded to any host */}
      <img
        src={b.image}
        alt={b.title}
        loading="lazy"
        draggable={false}
        className="h-auto w-full [aspect-ratio:auto_4/1]"
      />
    </picture>
  )
  return (
    <section aria-label={offers} className="content-container py-3 small:py-5">
      {banners.length === 1 ? (
        wrap(banners[0], frame, picture(banners[0]))
      ) : (
        <Carousel label={offers} autoplay controls>
          {banners.slice(0, 5).map((b) => (
            <li key={b.id} className="w-[92%] shrink-0 snap-start small:w-full">{wrap(b, frame, picture(b))}</li>
          ))}
        </Carousel>
      )}
    </section>
  )
}

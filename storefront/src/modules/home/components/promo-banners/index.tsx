import { PromoBanner } from "@lib/data/kc"
import { getT } from "@lib/i18n/server"
import Carousel from "@modules/common/components/carousel"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

/**
 * Promotional banners set up in Admin > Banners. One banner is a plain image; several become a swipeable,
 * auto-advancing row. Images keep their own shape (never cropped), so banners in one slot should share a ratio.
 * Renders nothing when no banner is live for this spot.
 */
export default async function PromoBanners({ banners }: { banners: PromoBanner[] }) {
  if (!banners.length) return null
  const offers = (await getT())("Offers", "অফার")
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
  const item = (b: PromoBanner) =>
    !b.link ? (
      <span className={frame}>{picture(b)}</span>
    ) : /^https?:\/\//.test(b.link) ? (
      <a href={b.link} target="_blank" rel="noreferrer" className={frame}>{picture(b)}</a>
    ) : (
      <LocalizedClientLink href={b.link.startsWith("/") ? b.link : `/${b.link}`} className={frame}>{picture(b)}</LocalizedClientLink>
    )
  return (
    <section aria-label={offers} className="content-container py-3 small:py-5">
      {banners.length === 1 ? (
        item(banners[0])
      ) : (
        <Carousel label={offers} autoplay>
          {banners.map((b) => (
            <li key={b.id} className="w-full shrink-0 snap-start">{item(b)}</li>
          ))}
        </Carousel>
      )}
    </section>
  )
}

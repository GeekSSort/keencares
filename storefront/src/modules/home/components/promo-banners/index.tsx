import { PromoBanner } from "@lib/data/kc"
import Carousel from "@modules/common/components/carousel"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

/**
 * Promotional banners set up in Admin > Banners. One banner is a plain image; several become a swipeable,
 * auto-advancing row. Renders nothing when no banner is live for this spot.
 */
export default function PromoBanners({ banners, priority = false }: { banners: PromoBanner[]; priority?: boolean }) {
  if (!banners.length) return null
  const frame = "block overflow-hidden rounded-2xl border-2 border-blk-ink bg-blk-paper small:rounded-[28px]"
  const picture = (b: PromoBanner, first: boolean) => (
    <picture>
      {b.image_mobile && <source media="(max-width: 1023px)" srcSet={b.image_mobile} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- art-directed <picture>, uploaded to any host */}
      <img
        src={b.image}
        alt={b.title}
        loading={priority && first ? "eager" : "lazy"}
        fetchPriority={priority && first ? "high" : undefined}
        draggable={false}
        className={`w-full object-cover small:aspect-[4/1] ${b.image_mobile ? "aspect-[4/3]" : "aspect-[16/7]"}`}
      />
    </picture>
  )
  const item = (b: PromoBanner, first: boolean) =>
    !b.link ? (
      <span className={frame}>{picture(b, first)}</span>
    ) : /^https?:\/\//.test(b.link) ? (
      <a href={b.link} target="_blank" rel="noreferrer" className={frame}>{picture(b, first)}</a>
    ) : (
      <LocalizedClientLink href={b.link.startsWith("/") ? b.link : `/${b.link}`} className={frame}>{picture(b, first)}</LocalizedClientLink>
    )
  return (
    <section aria-label="Offers" className="content-container py-3 small:py-5">
      {banners.length === 1 ? (
        item(banners[0], true)
      ) : (
        <Carousel label="Offers" autoplay>
          {banners.map((b, i) => (
            <li key={b.id} className="w-full shrink-0 snap-start">{item(b, i === 0)}</li>
          ))}
        </Carousel>
      )}
    </section>
  )
}

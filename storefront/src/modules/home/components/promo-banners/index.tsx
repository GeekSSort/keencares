import { PromoBanner } from "@lib/data/kc"
import { getT } from "@lib/i18n/server"
import { canOptimise } from "@lib/util/banner-image"
import Carousel from "@modules/common/components/carousel"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image, { getImageProps } from "next/image"

/** the optional phone picture of a wide poster is 800 x 400 (2:1), not the 4:1 of the wide one */
const PHONE_W = 800
const PHONE_H = 400

const COLS = { 2: "small:grid-cols-2", 3: "small:grid-cols-3", 4: "small:grid-cols-4", 6: "small:grid-cols-6" } as const

/**
 * Promotional banners set up in Admin > Banners.
 * - `row` (default): one banner is a plain image; several become a swipeable, auto-advancing row. Images keep their own shape
 *   (never cropped), so banners in one slot should share a ratio.
 * - `strip`: a thin full-width image, up to two stacked.
 * - `grid`: a headed grid of equal tiles (`cols` across on a computer, `phone` across on a phone; `scroll` makes it a swipeable row on
 *   a phone). Tiles are `square` or `poster` (1200x520) and are cropped to fit.
 * Renders nothing when no banner is live for this spot.
 * Pictures on an allowed host go through /_next/image (resized, WebP / AVIF, cached at Cloudflare for 30 days); a picture from any
 * other address is shown as it is (see lib/util/banner-image.ts).
 */
export default async function PromoBanners({
  banners,
  layout = "row",
  cols = 4,
  phone = 2,
  tile = "square",
  scroll = false,
  title,
  priority = false,
}: {
  banners: PromoBanner[]
  layout?: "row" | "strip" | "grid"
  cols?: 2 | 3 | 4 | 6
  phone?: 1 | 2
  tile?: "square" | "poster"
  scroll?: boolean
  title?: string
  /** the first picture is what the visitor sees first (the poster under the big slider): load it at once, not lazily */
  priority?: boolean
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
              <WideImage src={b.image} alt={b.title} w={1600} h={160} />
            )}
          </div>
        ))}
      </section>
    )
  }

  if (layout === "grid") {
    // what the browser should download: the tile's width on a computer (one column of `cols`), on a phone a swipe-row tile or half the screen
    const tileSizes = `(min-width: 1024px) ${Math.round(100 / cols)}vw, ${scroll ? (tile === "poster" ? "82vw" : "44vw") : phone === 1 ? "100vw" : "50vw"}`
    const frame = `relative block overflow-hidden rounded-2xl border-2 border-blk-ink bg-blk-paper small:rounded-[28px] ${tile === "square" ? "aspect-square" : "aspect-[1200/520]"}`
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
                canOptimise(b.image) ? (
                  <Image src={b.image} alt={b.title} fill sizes={tileSizes} draggable={false} className="object-cover" />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- an address next/image is not set up for
                  <img src={b.image} alt={b.title} loading="lazy" draggable={false} className="h-full w-full object-cover" />
                )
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
  const picture = (b: PromoBanner, first = false) => (
    <WideImage src={b.image} alt={b.title} w={1600} h={400} phoneSrc={b.image_mobile} priority={priority && first} />
  )
  return (
    <section aria-label={offers} className="content-container py-3 small:py-5">
      {banners.length === 1 ? (
        wrap(banners[0], frame, picture(banners[0], true))
      ) : (
        <Carousel label={offers} autoplay controls>
          {banners.slice(0, 5).map((b, i) => (
            <li key={b.id} className="w-[92%] shrink-0 snap-start small:w-full">{wrap(b, frame, picture(b, i === 0))}</li>
          ))}
        </Carousel>
      )}
    </section>
  )
}

/**
 * A picture shown whole at its own shape (never cropped): the wide poster, the thin strip. `phoneSrc` is the optional separate picture
 * for screens under 1024px. The 4:1 (or 10:1) width and height only reserve the space before it loads; the picture keeps its own shape.
 */
function WideImage({ src, alt, w, h, phoneSrc, priority = false }: { src: string; alt: string; w: number; h: number; phoneSrc?: string | null; priority?: boolean }) {
  const common = { alt, sizes: "(min-width: 1440px) 1392px, 100vw", quality: 75 }
  if (!canOptimise(src)) {
    return (
      <picture>
        {phoneSrc && <source media="(max-width: 1023px)" srcSet={phoneSrc} width={PHONE_W} height={PHONE_H} />}
        {/* eslint-disable-next-line @next/next/no-img-element -- an address next/image is not set up for */}
        <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} draggable={false} className="h-auto w-full" style={{ aspectRatio: `auto ${w} / ${h}` }} />
      </picture>
    )
  }
  const {
    props: { srcSet, ...img },
  } = getImageProps({ ...common, src, width: w, height: h })
  const phone = phoneSrc && canOptimise(phoneSrc) ? getImageProps({ ...common, src: phoneSrc, width: PHONE_W, height: PHONE_H }).props.srcSet : null
  return (
    <picture>
      {/* width and height on the phone <source> reserve the phone picture's own 2:1 shape, so the page does not jump when it arrives */}
      {phone && <source media="(max-width: 1023px)" srcSet={phone} sizes={common.sizes} width={PHONE_W} height={PHONE_H} />}
      {phoneSrc && !phone && <source media="(max-width: 1023px)" srcSet={phoneSrc} width={PHONE_W} height={PHONE_H} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- the props come from getImageProps, so the picture is resized by /_next/image */}
      <img {...img} srcSet={srcSet} alt={alt} loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} draggable={false} className="h-auto w-full" />
    </picture>
  )
}

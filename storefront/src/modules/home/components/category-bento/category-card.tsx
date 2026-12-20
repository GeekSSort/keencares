import { canOptimise } from "@lib/util/banner-image"
import Image from "next/image"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CardPhoto from "./card-photo"

/**
 * One "Shop by category" card: name and product count on the left, centred top to bottom (the owner's design, 20 Dec 2026), up to three product photos on the right. The whole card is the link.
 * `tone` is the soft card colour (see `cardTone()`).
 *
 * The photos are shot on white and multiplied into the card colour. For that to work nothing between a photo and the card may create a
 * stacking context (no transform, opacity, filter or z-index on the photo wrappers), so the hover motion is on the card itself.
 * Inline backgrounds stay in force in dark mode, where a global rule would otherwise paint photo wrappers white.
 *
 * Behind the pictures sits a big near-white circle (the owner's design, 20 Dec 2026): 70% of the card wide, its left edge at 51% and
 * centred top to bottom, so the card's edges cut it off at the top, right and bottom. It is the card colour mixed 80% into white, a
 * fixed colour (not `bg-white`, which turns dark in dark mode; the card's `kc-dim` already dims it there). It comes before the pictures,
 * so they are drawn on it, and the photos' multiply blend takes the circle's colour where they overlap it.
 * The pictures fill most of the right half, so they stand big on the circle instead of small at the bottom. The owner's own picture
 * (already cut out and trimmed by the admin) gets the most room, from 44% of the width to 2% from the right and 5% from the top and
 * bottom, centred on the circle as in the owner's design; product photos get 46% to 3%, 7% to 9%, standing on one line, and are
 * zoomed past their own white margins (`CardPhoto`).
 */
export default function CategoryCard({
  href,
  name,
  countLabel,
  images,
  image,
  tone,
}: {
  href: string
  name: string
  /** "35 products", already in the shopper's language; empty for none */
  countLabel: string
  images: string[]
  /** a picture set on the category in admin; when present it replaces the product photos */
  image?: string
  tone: string
}) {
  const photos = images.slice(0, 3)
  return (
    <LocalizedClientLink
      href={href}
      className="group kc-light kc-dim relative flex h-full overflow-hidden transition-transform duration-300 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 rounded-[28px] items-center px-7"
      style={{ background: tone }}
    >
      <div className="relative z-10 flex w-[186px] max-w-[48%] flex-col gap-2.5">
        <p className="kc-shout text-[38px] !leading-[38px] !tracking-[-0.2px] text-blk-ink">{name}</p>
        {countLabel && <p className="text-[20px] font-medium leading-6 text-blk-ink">{countLabel}</p>}
      </div>

      <span
        aria-hidden
        className="pointer-events-none absolute left-[51%] top-1/2 aspect-square w-[70%] -translate-y-1/2 rounded-full"
        style={{ background: `color-mix(in srgb, ${tone} 20%, #fff)` }}
      />

      {image ? (
        <div aria-hidden className="absolute bottom-[5%] left-[44%] right-[2%] top-[5%]">
          <Image src={image} alt="" fill sizes="(min-width: 1024px) 260px, 240px" unoptimized={!canOptimise(image)} className="object-contain object-center" />
        </div>
      ) : photos.length > 0 && (
        <div aria-hidden className="absolute bottom-[9%] left-[46%] right-[3%] top-[7%] flex items-end justify-center -space-x-[6%]">
          {photos.map((src, n) => (
            <CardPhoto key={src + n} src={src} three={photos.length > 2} />
          ))}
        </div>
      )}
    </LocalizedClientLink>
  )
}

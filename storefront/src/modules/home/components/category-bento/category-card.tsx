import { canOptimise } from "@lib/util/banner-image"
import Image from "next/image"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CardPhoto from "./card-photo"

/**
 * One "Shop by category" card: name and product count on the left, up to three product photos on the right. The whole card is the link.
 * `tone` is the soft card colour (see `cardTone()`).
 *
 * The photos are shot on white and multiplied into the card colour. For that to work nothing between a photo and the card may create a
 * stacking context (no transform, opacity, filter or z-index on the photo wrappers), so the hover motion is on the card itself.
 * Inline backgrounds stay in force in dark mode, where a global rule would otherwise paint photo wrappers white.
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
      className="group kc-light kc-dim relative flex h-full overflow-hidden transition-transform duration-300 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 rounded-[28px] px-7 pt-11"
      style={{ background: tone }}
    >
      <div className="relative z-10 flex w-[186px] max-w-[48%] flex-col gap-1.5">
        <p className="kc-shout text-[38px] !leading-[38px] !tracking-[-0.2px] text-blk-ink">{name}</p>
        {countLabel && <p className="text-[20px] font-medium leading-6 text-blk-ink">{countLabel}</p>}
      </div>

      {image ? (
        <div aria-hidden className="absolute bottom-4 left-[47.9%] right-5 top-6">
          <Image src={image} alt="" fill sizes="240px" unoptimized={!canOptimise(image)} className="object-contain object-bottom" />
        </div>
      ) : photos.length > 0 && (
        <div aria-hidden className="absolute bottom-4 left-[47.9%] right-5 top-6 flex items-end justify-end -space-x-[10%]">
          {photos.map((src, n) => (
            <CardPhoto key={src + n} src={src} />
          ))}
        </div>
      )}
    </LocalizedClientLink>
  )
}

import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PlaceholderImage from "@modules/common/icons/placeholder-image"
import Image from "next/image"
import PreviewPrice from "./price"
import QuickAdd from "../quick-add"
import PhotoMark from "@modules/common/components/photo-mark"
import { getT } from "@lib/i18n/server"
import { getDisplay } from "@lib/data/kc"
import { cardData } from "@lib/tracking/item"

export const isSoldOut = (product: HttpTypes.StoreProduct) =>
  !!product.variants?.length &&
  product.variants.every(
    (v: any) => v.manage_inventory && !v.allow_backorder && (v.inventory_quantity ?? 0) <= 0
  )

/**
 * The product card used by every shelf and grid: a tall pastel photo well (the colour of the product's category) with a tilted
 * discount sticker and a "+ Add" button on it, then the title and the price. Titles take two lines in a fixed slot so a row of cards
 * lines up whatever the length.
 */
export default async function ProductPreview({
  product,
  eager = false,
  hoverAdd = false,
}: {
  product: HttpTypes.StoreProduct
  /** above the fold: load the photo now, ahead of the lazy ones (the first row of a product grid) */
  eager?: boolean
  /** the "+ Add" button stays hidden until the card is hovered (or the button is focused); a touch screen cannot hover, so it is always shown there */
  hoverAdd?: boolean
  isFeatured?: boolean
  region?: HttpTypes.StoreRegion
}) {
  const [t, display] = await Promise.all([getT(), getDisplay()])
  const { cheapestPrice } = getProductPrice({ product })
  const image = product.thumbnail || product.images?.[0]?.url
  const soldOut = isSoldOut(product)
  const discount =
    cheapestPrice?.price_type === "sale" ? Number(cheapestPrice.percentage_diff) : 0

  const singleVariant = product.variants?.length === 1 ? product.variants[0] : null

  return (
    <div className="group relative flex h-full w-full min-w-0 flex-col" data-product-card data-track-item={cardData(product)}>
      <LocalizedClientLink
        href={`/products/${product.handle}`}
        className="flex h-full flex-col"
        data-testid="product-wrapper"
        title={product.title}
      >
        <div
          className="relative aspect-[4/5] small:aspect-square shrink-0 overflow-hidden rounded-[22px] bg-blk-photo transition-transform duration-300 group-hover:-translate-y-1 small:urd-[28]"
        >
          {image ? (
            <Image
              src={image}
              alt={product.title}
              fill
              loading={eager ? "eager" : undefined}
              fetchPriority={eager ? "high" : undefined}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 320px"
              className="object-contain p-[6%] mix-blend-multiply transition-transform duration-500 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06] small:p-[5%]"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <PlaceholderImage size={24} />
            </div>
          )}
          {/* the round "% Off" sticker over the picture: drawn only when the owner has switched it on (admin > Settings > Store > Display); the prices below always show */}
          {display.discount_pill && discount > 0 && !soldOut && (
            <span className="absolute left-2.5 top-3 -rotate-[8deg] rounded-full border-2 border-blk-ink bg-blk-sticker px-3 py-0.5 text-[14px] font-extrabold text-blk-ink transition-transform duration-300 group-hover:rotate-[4deg] group-hover:scale-105 small:left-4 small:top-4 small:px-4 small:py-1 small:fs-[22]">
              {t(`${discount}% Off`, `${discount}% ছাড়`)}
            </span>
          )}
          {image && display.photo_mark && <PhotoMark />}
          {soldOut && (
            <span className="absolute left-2.5 top-3 rounded-full bg-blk-ink px-3 py-1 text-[12px] font-bold text-white small:left-4 small:top-4 small:text-[14px]">
              {t("Sold out", "স্টক শেষ")}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col pt-3 small:pt-4">
          <h3
            className="min-h-[2.6em] text-[14px] font-medium leading-[1.3] text-blk-ink max-small:text-center small:text-[16px]"
            data-testid="product-title"
          >
            {product.title}
          </h3>
          <div className="mt-auto flex items-baseline gap-x-3 overflow-hidden whitespace-nowrap pt-2 max-small:justify-center">
            {cheapestPrice && <PreviewPrice price={cheapestPrice} />}
          </div>
        </div>
      </LocalizedClientLink>

      {singleVariant && !soldOut && (
        // Same box as the photo, so the button always sits on its corner
        <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[4/5] small:aspect-square">
          <div
            className={`pointer-events-auto absolute bottom-2.5 right-2.5 small:bottom-3 small:right-3 medium:bottom-4 medium:right-4 ${
              hoverAdd
                ? "transition-[opacity,transform] duration-200 [@media(hover:hover)]:pointer-events-none [@media(hover:hover)]:translate-y-1 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:pointer-events-auto [@media(hover:hover)]:group-hover:translate-y-0 [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:focus-within:pointer-events-auto [@media(hover:hover)]:focus-within:translate-y-0 [@media(hover:hover)]:focus-within:opacity-100"
                : ""
            }`}
          >
            <QuickAdd variantId={singleVariant.id} title={product.title} size="md" />
          </div>
        </div>
      )}
    </div>
  )
}

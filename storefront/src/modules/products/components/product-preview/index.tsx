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
 * The product card used by every shelf and grid: one rounded box holding the photo well, the name and the price, with a round cart
 * button at the end of the price row. The name is always two lines tall (longer names are cut with "…"), so every card in a row is
 * the same height and the prices line up.
 */
export default async function ProductPreview({
  product,
  eager = false,
}: {
  product: HttpTypes.StoreProduct
  /** above the fold: load the photo now, ahead of the lazy ones (the first row of a product grid) */
  eager?: boolean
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
  const canAdd = !!singleVariant && !soldOut

  return (
    <div
      className="group relative flex h-full w-full min-w-0 flex-col rounded-[22px] border border-blk-ink/10 bg-white p-2 transition-[box-shadow,transform] duration-300 hover:-translate-y-1 hover:shadow-[0_12px_28px_rgba(14,40,26,0.10)] small:p-2.5 small:urd-[28]"
      data-product-card
      data-track-item={cardData(product)}
    >
      <LocalizedClientLink
        href={`/products/${product.handle}`}
        className="flex flex-1 flex-col"
        data-testid="product-wrapper"
        title={product.title}
      >
        <div className="relative aspect-[4/5] shrink-0 overflow-hidden rounded-[16px] bg-blk-photo small:aspect-square small:urd-[22]">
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

        <div className="flex flex-1 flex-col px-1 pt-2.5 small:px-1.5 small:pt-3">
          <h3
            className="line-clamp-2 min-h-[2lh] text-[14px] font-medium leading-[1.3] text-blk-ink small:text-[16px]"
            data-testid="product-title"
          >
            {product.title}
          </h3>
          {/* the price row keeps room on the right for the cart button, which sits on top of it (a button cannot live inside a link) */}
          {/* phones stack the old price under the price, because side by side it was cut to "৳…" next to the button */}
          <div className={`mt-auto flex h-11 flex-col justify-start overflow-hidden whitespace-nowrap pt-1 leading-tight small:h-12 small:flex-row small:items-center small:gap-x-3 ${canAdd ? "pr-12 small:pr-14" : ""}`}>
            {cheapestPrice && <PreviewPrice price={cheapestPrice} />}
          </div>
        </div>
      </LocalizedClientLink>

      {canAdd && (
        <div className="absolute bottom-2 right-2 small:bottom-2.5 small:right-2.5">
          <QuickAdd variantId={singleVariant.id} title={product.title} size="icon" />
        </div>
      )}
    </div>
  )
}

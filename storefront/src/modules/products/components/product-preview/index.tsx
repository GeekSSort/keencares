import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PlaceholderImage from "@modules/common/icons/placeholder-image"
import Image from "next/image"
import PreviewPrice from "./price"
import QuickAdd from "../quick-add"
import { themeFor } from "@lib/util/category-theme"
import { getRatingSummaries } from "@lib/data/pdp"
import { getT } from "@lib/i18n/server"

export const isSoldOut = (product: HttpTypes.StoreProduct) =>
  !!product.variants?.length &&
  product.variants.every(
    (v: any) => v.manage_inventory && !v.allow_backorder && (v.inventory_quantity ?? 0) <= 0
  )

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
  const t = await getT()
  const { cheapestPrice } = getProductPrice({ product })
  const image = product.thumbnail || product.images?.[0]?.url
  const soldOut = isSoldOut(product)
  const discount =
    cheapestPrice?.price_type === "sale" ? Number(cheapestPrice.percentage_diff) : 0

  const singleVariant = product.variants?.length === 1 ? product.variants[0] : null
  const theme = themeFor(product.categories?.[0]?.handle)
  const rating = (await getRatingSummaries([product.id]))[product.id]

  return (
    // Every slot below has a fixed height so cards in a row line up exactly,
    // whatever the title length, brand or rating.
    <div className="group relative flex h-full w-full min-w-0 flex-col" data-product-card>
      <LocalizedClientLink
        href={`/products/${product.handle}`}
        className="flex h-full flex-col"
        data-testid="product-wrapper"
        title={product.title}
      >
        <div
          className="relative aspect-square shrink-0 overflow-hidden rounded-[18px] small:rounded-[26px] border-2 border-transparent transition-all duration-300 group-hover:-translate-y-1 group-hover:border-blk-ink group-hover:shadow-[5px_5px_0_rgb(var(--kc-shadow))]"
          style={{ background: theme.tint }}
        >
          {image ? (
            <Image
              src={image}
              alt={product.title}
              fill
              loading={eager ? "eager" : undefined}
              fetchPriority={eager ? "high" : undefined}
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 280px"
              className="object-contain p-[11%] small:p-[14%] mix-blend-multiply transition-transform duration-500 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] group-hover:-rotate-3 group-hover:scale-[1.08]"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <PlaceholderImage size={24} />
            </div>
          )}
          {discount > 0 && !soldOut && (
            <span className="absolute left-2.5 top-2.5 small:left-3 small:top-3 -rotate-6 rounded-full border-2 border-blk-ink bg-blk-lime px-2 small:px-2.5 py-0.5 text-[12px] small:text-[14px] font-extrabold text-blk-ink transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110">
              {t(`${discount}% Off`, `${discount}% ছাড়`)}
            </span>
          )}
          {soldOut && (
            <span className="absolute left-2.5 top-2.5 small:left-3 small:top-3 rounded-full bg-blk-ink px-2.5 py-0.5 text-[12px] font-bold text-white">
              {t("Sold out", "স্টক শেষ")}
            </span>
          )}
        </div>

        <div className="flex flex-1 flex-col pr-1 pt-2.5 small:pt-3">
          <p className="h-[16px] small:h-[18px] truncate text-[12px] font-bold uppercase max-small:text-center leading-[16px] small:leading-[18px] tracking-wide text-blk-ink/70">
            {product.collection?.title || "\u00a0"}
          </p>
          <h3
            className="mt-0.5 line-clamp-2 h-[2.6em] text-[14px] small:text-[16px] font-medium leading-[1.3] text-blk-ink max-small:text-center"
            data-testid="product-title"
          >
            {product.title}
          </h3>
          <p
            className="mt-0.5 small:mt-1 flex h-[16px] small:h-[18px] items-center gap-1 text-[12px] small:text-[14px] font-bold leading-none max-small:justify-center"
            aria-label={rating?.count ? t(`Rated ${rating.average} out of 5 from ${rating.count} reviews`, `${rating.count}টি রিভিউ, রেটিং ৫-এ ${rating.average}`) : undefined}
          >
            {rating?.count ? (
              <>
                <span className="text-[#F5A524]" aria-hidden>★</span>
                {rating.average.toFixed(1)}
                <span className="font-semibold text-blk-ink/70">({rating.count})</span>
              </>
            ) : null}
          </p>
          <div className="mt-auto flex items-baseline gap-x-2 overflow-hidden whitespace-nowrap pt-1.5 max-small:justify-center">
            {cheapestPrice && <PreviewPrice price={cheapestPrice} />}
          </div>
        </div>
      </LocalizedClientLink>

      {singleVariant && !soldOut && (
        // Same square as the photo, so the button always sits on its corner
        <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
          <div className="pointer-events-auto absolute bottom-2.5 right-2.5">
            <QuickAdd variantId={singleVariant.id} title={product.title} />
          </div>
        </div>
      )}
    </div>
  )
}

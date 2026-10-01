import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PlaceholderImage from "@modules/common/icons/placeholder-image"
import Image from "next/image"
import PreviewPrice from "./price"
import QuickAdd from "../quick-add"
import { themeFor } from "@lib/util/category-theme"
import { getRatingSummaries } from "@lib/data/pdp"

export const isSoldOut = (product: HttpTypes.StoreProduct) =>
  !!product.variants?.length &&
  product.variants.every(
    (v: any) => v.manage_inventory && !v.allow_backorder && (v.inventory_quantity ?? 0) <= 0
  )

export default async function ProductPreview({
  product,
}: {
  product: HttpTypes.StoreProduct
  isFeatured?: boolean
  region?: HttpTypes.StoreRegion
}) {
  const { cheapestPrice } = getProductPrice({ product })
  const image = product.thumbnail || product.images?.[0]?.url
  const soldOut = isSoldOut(product)
  const discount =
    cheapestPrice?.price_type === "sale" ? Number(cheapestPrice.percentage_diff) : 0

  const singleVariant = product.variants?.length === 1 ? product.variants[0] : null
  const theme = themeFor(product.categories?.[0]?.handle)
  const rating = (await getRatingSummaries([product.id]))[product.id]

  return (
    <div className="group relative h-full" data-product-card>
      <LocalizedClientLink
        href={`/products/${product.handle}`}
        className="block h-full"
        data-testid="product-wrapper"
      >
        <div
          className="relative aspect-square rounded-[26px] overflow-hidden border-2 border-transparent transition-all duration-300 group-hover:border-blk-ink group-hover:shadow-[5px_5px_0_#10201A] group-hover:-translate-y-1"
          style={{ background: theme.tint }}
        >
          {image ? (
            <Image
              src={image}
              alt={product.title}
              fill
              sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 280px"
              className="object-contain p-6 mix-blend-multiply transition-transform duration-500 [transition-timing-function:cubic-bezier(0.34,1.56,0.64,1)] group-hover:scale-[1.08] group-hover:-rotate-3"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <PlaceholderImage size={24} />
            </div>
          )}
          {discount > 0 && !soldOut && (
            <span className="absolute left-3 top-3 -rotate-6 rounded-full border-2 border-blk-ink bg-blk-lime px-2.5 py-0.5 text-[13px] font-extrabold text-blk-ink transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110">
              −{discount}%
            </span>
          )}
          {soldOut && (
            <span className="absolute left-3 top-3 rounded-full bg-blk-ink px-2.5 py-0.5 text-[12px] font-bold text-white">
              Sold out
            </span>
          )}
        </div>

        <div className="pt-3 pr-1">
          {product.collection?.title && (
            <p className="text-[12px] font-bold uppercase tracking-wide text-blk-ink/60 mb-0.5">{product.collection.title}</p>
          )}
          <h3
            className="text-[15px] font-medium leading-snug text-blk-ink line-clamp-2 min-h-[2.6em]"
            data-testid="product-title"
          >
            {product.title}
          </h3>
          {rating?.count ? (
            <p className="mt-1 flex items-center gap-1 text-[13px] font-bold" aria-label={`Rated ${rating.average} out of 5 from ${rating.count} reviews`}>
              <span className="text-[#F5A524]" aria-hidden>★</span>
              {rating.average.toFixed(1)}
              <span className="font-semibold text-blk-ink/50">({rating.count})</span>
            </p>
          ) : null}
          <div className="mt-1.5 flex items-baseline gap-x-2">
            {cheapestPrice && <PreviewPrice price={cheapestPrice} />}
          </div>
        </div>
      </LocalizedClientLink>

      {singleVariant && !soldOut && (
        // Same square as the photo, so the button always sits on its corner
        <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
          <div className="pointer-events-auto absolute bottom-3 right-3 transition-all duration-300 ease-out small:translate-y-2 small:opacity-0 small:group-hover:translate-y-0 small:group-hover:opacity-100 small:group-focus-within:translate-y-0 small:group-focus-within:opacity-100 [@media(hover:none)]:translate-y-0 [@media(hover:none)]:opacity-100">
            <QuickAdd variantId={singleVariant.id} title={product.title} />
          </div>
        </div>
      )}
    </div>
  )
}

import { getProductPrice } from "@lib/util/get-product-price"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"

export default function ProductPrice({
  product,
  variant,
  mrp,
}: {
  product: HttpTypes.StoreProduct
  variant?: HttpTypes.StoreProductVariant
  /** Printed MRP from the admin "Product page details" (shown when higher than our price) */
  mrp?: number
}) {
  const { cheapestPrice, variantPrice } = getProductPrice({ product, variantId: variant?.id })
  const selectedPrice = variant ? variantPrice : cheapestPrice

  if (!selectedPrice) {
    return <div className="block w-32 h-9 rounded bg-kc-mist animate-pulse" />
  }

  const onSale = selectedPrice.price_type === "sale"
  const was = onSale ? selectedPrice.original_price_number : mrp && mrp > selectedPrice.calculated_price_number ? mrp : null
  const wasText = onSale ? selectedPrice.original_price : was ? convertToLocale({ amount: was, currency_code: selectedPrice.currency_code }) : null
  const pct = was ? Math.round(((was - selectedPrice.calculated_price_number) / was) * 100) : 0

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span className="kc-shout text-[56px] text-blk-ink">
        {!variant && (product.variants?.length ?? 0) > 1 && (
          <span className="text-[16px] font-sans font-normal text-blk-ink/60 mr-1">From</span>
        )}
        <span data-testid="product-price" data-value={selectedPrice.calculated_price_number}>
          {selectedPrice.calculated_price}
        </span>
      </span>
      {was && pct > 0 && (
        <>
          <span className="text-[18px] font-semibold text-blk-ink/50" data-testid="original-product-price" data-value={was}>
            {!onSale && <span className="mr-1 text-[13px] font-bold uppercase no-underline">MRP</span>}
            <span className="line-through">{wasText}</span>
          </span>
          <span className="-rotate-3 rounded-full border-2 border-blk-ink bg-blk-lime px-3 py-0.5 text-[14px] font-extrabold text-blk-ink motion-safe:animate-kc-wiggle">
            Save {pct}%
          </span>
        </>
      )}
    </div>
  )
}

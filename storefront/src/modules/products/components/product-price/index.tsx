import { believableWas } from "@lib/util/old-price"
import { useT } from "@lib/i18n/client"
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
  const t = useT()
  const { cheapestPrice, variantPrice } = getProductPrice({ product, variantId: variant?.id })
  const selectedPrice = variant ? variantPrice : cheapestPrice

  if (!selectedPrice) {
    return <div className="block w-32 h-9 rounded bg-kc-mist animate-pulse" />
  }

  const onSale = selectedPrice.price_type === "sale"
  const was = onSale ? selectedPrice.original_price_number : believableWas(mrp, selectedPrice.calculated_price_number)
  const wasText = onSale ? selectedPrice.original_price : was ? convertToLocale({ amount: was, currency_code: selectedPrice.currency_code }) : null
  const pct = was ? Math.round(((was - selectedPrice.calculated_price_number) / was) * 100) : 0

  return (
    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 max-small:justify-center small:gap-x-3">
      <span className="kc-shout text-[36px] text-blk-ink small:text-[56px]">
        {!variant && (product.variants?.length ?? 0) > 1 && (
          <span className="mr-1 font-sans text-[14px] font-normal text-blk-ink/70 small:text-[16px]">{t("From", "শুরু")}</span>
        )}
        <span data-testid="product-price" data-value={selectedPrice.calculated_price_number}>
          {selectedPrice.calculated_price}
        </span>
      </span>
      {was && pct > 0 && (
        <>
          <span className="text-[16px] font-semibold text-blk-ink/70 small:text-[18px]" data-testid="original-product-price" data-value={was}>
            {!onSale && <span className="mr-1 text-[12px] font-bold uppercase no-underline small:text-[14px]">MRP</span>}
            <span className="line-through">{wasText}</span>
          </span>
          <span className="rounded-full bg-blk-lime px-2.5 py-0.5 text-[14px] font-extrabold text-blk-ink small:-rotate-3 small:border-2 small:border-blk-ink small:px-3 small:text-[14px] small:motion-safe:animate-kc-wiggle">
            {t(`Save ${pct}%`, `${pct}% ছাড়`)}
          </span>
        </>
      )}
    </div>
  )
}

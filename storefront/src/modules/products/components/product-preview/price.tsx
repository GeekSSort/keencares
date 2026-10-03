import { VariantPrice } from "types/global"

export default async function PreviewPrice({ price }: { price: VariantPrice }) {
  if (!price) {
    return null
  }

  return (
    <>
      <span className="shrink-0 text-[16px] small:text-[18px] font-extrabold text-blk-ink" data-testid="price">
        {price.calculated_price}
      </span>
      {price.price_type === "sale" && (
        <span className="truncate text-[14px] text-blk-ink/70 line-through" data-testid="original-price">
          {price.original_price}
        </span>
      )}
    </>
  )
}

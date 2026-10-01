import { VariantPrice } from "types/global"

export default async function PreviewPrice({ price }: { price: VariantPrice }) {
  if (!price) {
    return null
  }

  return (
    <>
      <span className="text-[18px] font-extrabold text-blk-ink" data-testid="price">
        {price.calculated_price}
      </span>
      {price.price_type === "sale" && (
        <span className="text-[13px] line-through text-blk-ink/50" data-testid="original-price">
          {price.original_price}
        </span>
      )}
    </>
  )
}

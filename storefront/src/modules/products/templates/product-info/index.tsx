import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Stars from "@modules/products/components/pdp/stars"
import { Icon } from "@modules/common/icons/kc-icons"

type ProductInfoProps = {
  product: HttpTypes.StoreProduct
  category?: { name: string; handle: string; bg: string; fg: string }
  rating?: { average: number; count: number }
  sold?: number
}

const ProductInfo = ({ product, category, rating, sold = 0 }: ProductInfoProps) => {
  const highlights = String(product.metadata?.kc_highlights || "")
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 6)

  return (
    <div id="product-info" className="flex flex-col gap-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {category && (
          <LocalizedClientLink
            href={`/categories/${category.handle}`}
            className="inline-flex h-8 items-center rounded-full px-3.5 text-[13px] font-bold transition-transform hover:-translate-y-0.5"
            style={{ background: category.bg, color: category.fg }}
          >
            {category.name}
          </LocalizedClientLink>
        )}
        {product.collection && (
          <LocalizedClientLink
            href={`/collections/${product.collection.handle}`}
            className="inline-flex h-8 items-center rounded-full border-2 border-blk-ink px-3.5 text-[13px] font-bold uppercase tracking-wide transition-colors hover:bg-blk-ink hover:text-white"
          >
            {product.collection.title}
          </LocalizedClientLink>
        )}
        {product.metadata?.kc_origin ? (
          <span className="inline-flex h-8 items-center rounded-full bg-blk-paper px-3.5 text-[13px] font-bold">
            Imported from {String(product.metadata.kc_origin)}
          </span>
        ) : null}
      </div>

      <h1 className="kc-shout text-[40px] small:text-[56px] leading-[0.95]" data-testid="product-title">
        {product.title}
      </h1>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[14px] font-bold">
        {rating && rating.count > 0 ? (
          <a href="#reviews" className="group inline-flex items-center gap-2">
            <Stars value={rating.average} size={18} />
            <span>{rating.average.toFixed(1)}</span>
            <span className="text-blk-ink/60 underline-offset-4 group-hover:underline">
              {rating.count} review{rating.count === 1 ? "" : "s"}
            </span>
          </a>
        ) : (
          <a href="#reviews" className="text-blk-ink/60 underline underline-offset-4 hover:text-blk-green">Be the first to review</a>
        )}
        {sold >= 5 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blk-sun px-3 py-1">
            <Icon name="flame" size={16} className="shrink-0" />
            {sold >= 100 ? `${Math.floor(sold / 50) * 50}+` : `${sold}+`} sold
          </span>
        )}
        {product.metadata?.kc_net_qty ? <span className="text-blk-ink/60">{String(product.metadata.kc_net_qty)}</span> : null}
      </div>

      {highlights.length > 0 && (
        <ul className="grid gap-2 pt-1">
          {highlights.map((h, i) => (
            <li key={i} className="flex items-start gap-2.5 text-[16px] leading-snug motion-safe:animate-kc-fade-up" style={{ animationDelay: `${150 + i * 70}ms` }}>
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blk-green text-white">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" aria-hidden><path d="m5 12 5 5 9-10" /></svg>
              </span>
              {h}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default ProductInfo

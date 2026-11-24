import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Stars from "@modules/products/components/pdp/stars"
import { Icon } from "@modules/common/icons/kc-icons"
import { getT } from "@lib/i18n/server"
import { benefitLines, benefitParts } from "@lib/util/benefit"

type ProductInfoProps = {
  product: HttpTypes.StoreProduct
  category?: { name: string; handle: string; bg: string; fg: string }
  rating?: { average: number; count: number }
  sold?: number
}

const ProductInfo = async ({ product, category, rating, sold = 0 }: ProductInfoProps) => {
  const t = await getT()
  const highlights = benefitLines(product.metadata?.kc_highlights).slice(0, 6)

  const soldCount = sold >= 100 ? `${Math.floor(sold / 50) * 50}+` : `${sold}+`
  const soldText = sold >= 5 ? t(`${soldCount} sold`, `${soldCount} বিক্রি হয়েছে`) : null
  const reviewCount = rating ? t(`${rating.count} review${rating.count === 1 ? "" : "s"}`, `${rating.count}টি রিভিউ`) : ""
  const brand = product.collection
    ? { label: product.collection.title, href: `/collections/${product.collection.handle}` }
    : category
      ? { label: category.name, href: `/categories/${category.handle}` }
      : null

  return (
    <div id="product-info" className="flex flex-col gap-y-1.5 max-small:items-center max-small:text-center small:gap-y-4">
      {/* phones: quiet brand line above the title */}
      {brand && (
        <LocalizedClientLink href={brand.href} className="inline-flex min-h-11 items-center text-[14px] font-semibold text-blk-leaf active:opacity-60 small:hidden">
          {brand.label}
        </LocalizedClientLink>
      )}
      <div className="hidden flex-wrap items-center gap-2 small:flex">
        {category && (
          <LocalizedClientLink
            href={`/categories/${category.handle}`}
            className="inline-flex h-8 items-center rounded-full px-3.5 text-[14px] font-bold transition-transform hover:-translate-y-0.5"
            style={{ background: category.bg, color: category.fg }}
          >
            {category.name}
          </LocalizedClientLink>
        )}
        {product.collection && (
          <LocalizedClientLink
            href={`/collections/${product.collection.handle}`}
            className="inline-flex h-8 items-center rounded-full border-2 border-blk-ink px-3.5 text-[14px] font-bold uppercase tracking-wide transition-colors hover:bg-blk-ink hover:text-white"
          >
            {product.collection.title}
          </LocalizedClientLink>
        )}
        {product.metadata?.kc_origin ? (
          <span className="inline-flex h-8 items-center rounded-full bg-blk-paper px-3.5 text-[14px] font-bold">
            {t(`Imported from ${String(product.metadata.kc_origin)}`, `${String(product.metadata.kc_origin)} থেকে আমদানি`)}
          </span>
        ) : null}
      </div>

      <h1
        className="kc-shout text-[40px] leading-[0.95] max-small:!text-[24px] max-small:!font-sans max-small:!leading-[1.22] max-small:!tracking-[-0.015em] max-small:![font-stretch:100%] max-small:![word-spacing:normal] small:text-[56px]"
        data-testid="product-title"
      >
        {product.title}
      </h1>

      {/* phones: one quiet line — stars, count, sold */}
      <div className="flex flex-wrap items-center justify-center gap-x-1.5 text-[14px] text-blk-ink/70 small:hidden">
        <a href="#reviews" className="inline-flex min-h-11 items-center gap-1.5 active:opacity-60">
          {rating && rating.count > 0 ? (
            <>
              <Stars value={rating.average} size={14} fill="#E49B00" flat />
              <span className="font-semibold text-blk-ink">{rating.average.toFixed(1)}</span>
              <span>
                ({reviewCount})
              </span>
            </>
          ) : (
            <>
              <span>{t("Be the first to review", "প্রথম রিভিউ দিন")}</span>
            </>
          )}
        </a>
        {soldText && (
          <>
            <span aria-hidden>·</span>
            <span className="inline-flex items-center gap-1">
              <Icon name="flame" size={14} className="shrink-0 text-blk-leaf" />
              {soldText}
            </span>
          </>
        )}
        {product.metadata?.kc_net_qty ? (
          <>
            <span aria-hidden>·</span>
            <span>{String(product.metadata.kc_net_qty)}</span>
          </>
        ) : null}
      </div>

      <div className="hidden flex-wrap items-center gap-x-4 gap-y-2 text-[14px] font-bold small:flex">
        {rating && rating.count > 0 ? (
          <a href="#reviews" className="group inline-flex items-center gap-2">
            <Stars value={rating.average} size={18} fill="#E49B00" flat />
            <span>{rating.average.toFixed(1)}</span>
            <span className="text-blk-ink/70 underline-offset-4 group-hover:underline">
              {reviewCount}
            </span>
          </a>
        ) : (
          <a href="#reviews" className="text-blk-ink/70 underline underline-offset-4 hover:text-blk-leaf">{t("Be the first to review", "প্রথম রিভিউ দিন")}</a>
        )}
        {sold >= 5 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blk-lime px-3 py-1">
            <Icon name="flame" size={16} className="shrink-0" />
            {soldText}
          </span>
        )}
        {product.metadata?.kc_net_qty ? <span className="text-blk-ink/70">{String(product.metadata.kc_net_qty)}</span> : null}
      </div>

      {highlights.length > 0 && (
        // phones: the first three, left-aligned under the centred title (the reference pages all put 3 benefits between the name and the price)
        <ul className="grid gap-2 pt-1 max-small:w-full max-small:text-left max-small:[&>li:nth-child(n+4)]:hidden">
          {highlights.map((h, i) => (
            <li key={i} className="flex items-start gap-2.5 text-[16px] leading-snug max-small:text-[14px] motion-safe:animate-kc-fade-up" style={{ animationDelay: `${150 + i * 70}ms` }}>
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blk-green text-white">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" aria-hidden><path d="m5 12 5 5 9-10" /></svg>
              </span>
              {benefitParts(h).title}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default ProductInfo

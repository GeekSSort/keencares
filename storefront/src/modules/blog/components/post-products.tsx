import { getT } from "@lib/i18n/server"
import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import QuickAdd from "@modules/products/components/quick-add"
import Image from "next/image"
import { cardData } from "@lib/tracking/item"

/** One product, small: photo, name, price, and the add button (a link to the product when it has choices to make). `stacked`: the button sits under the name, for a narrow column. */
function Row({ p, view, stacked }: { p: HttpTypes.StoreProduct; view: string; stacked?: boolean }) {
  const price = getProductPrice({ product: p }).cheapestPrice
  const sale = price?.price_type === "sale"
  const single = p.variants?.length === 1 ? p.variants[0].id : null
  const action = single ? (
    <span data-track-item={cardData(p)}><QuickAdd variantId={single} title={p.title} /></span>
  ) : (
    <LocalizedClientLink href={`/products/${p.handle}`} className="kc-light inline-flex h-11 items-center rounded-full border-2 border-blk-ink px-3 text-[14px] font-bold">
      {view}
    </LocalizedClientLink>
  )
  const priceLine = (
    <p className="flex items-baseline gap-2 text-[14px]">
      <span className="font-extrabold">{price?.calculated_price}</span>
      {sale && <span className="text-[12px] line-through opacity-60">{price?.original_price}</span>}
    </p>
  )
  return (
    <li className="flex items-start gap-3" data-product-card>
      <LocalizedClientLink href={`/products/${p.handle}`} className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-blk-photo" aria-label={p.title}>
        {p.thumbnail && <Image src={p.thumbnail} alt="" fill sizes="64px" className="object-contain p-1.5 mix-blend-multiply" />}
      </LocalizedClientLink>
      <div className="min-w-0 flex-1">
        <LocalizedClientLink href={`/products/${p.handle}`} className="line-clamp-2 text-[14px] font-bold leading-snug hover:underline" title={p.title}>
          {p.title}
        </LocalizedClientLink>
        {stacked ? (
          <div className="mt-1.5 flex items-center justify-between gap-2">
            {priceLine}
            {action}
          </div>
        ) : (
          priceLine
        )}
      </div>
      {!stacked && <div className="self-center">{action}</div>}
    </li>
  )
}

/**
 * "Buy from this article": the products the article is about, each with a one-tap add. `rail` is the card in the reader's side
 * column (2 products); `strip` is the same at the end of the article for phones and tablets, where that column is hidden.
 */
export default async function PostProducts({ products, layout }: { products: HttpTypes.StoreProduct[]; layout: "rail" | "strip" }) {
  if (!products.length) return null
  const t = await getT()
  const view = t("View", "দেখুন")
  const title = t("Buy from this article", "এই লেখার পণ্য")
  // two products in both places (the strip used to list them all, which made the end of an article tall)
  const shown = products.slice(0, 2)

  if (layout === "rail") {
    return (
      <section aria-label={title} className="kc-light shrink-0 rounded-[24px] border-2 border-blk-ink bg-blk-lime p-4 text-blk-ink shadow-[4px_4px_0_rgb(var(--kc-shadow))]">
        <h2 className="kc-shout text-[22px] leading-tight">{title}</h2>
        <ul className="mt-3 flex flex-col gap-3">{shown.map((p) => <Row key={p.id} p={p} view={view} stacked />)}</ul>
        <LocalizedClientLink href="/store" className="mt-3 inline-block text-[14px] font-bold underline underline-offset-4">
          {t("See all products", "সব পণ্য দেখুন")}
        </LocalizedClientLink>
      </section>
    )
  }
  return (
    <section aria-label={title} className="kc-light mt-10 rounded-[24px] border-2 border-blk-ink bg-blk-lime p-5 text-blk-ink shadow-[4px_4px_0_rgb(var(--kc-shadow))] small:hidden">
      <h2 className="kc-shout text-[24px] leading-tight">{title}</h2>
      <ul className="mt-4 flex flex-col gap-4">{shown.map((p) => <Row key={p.id} p={p} view={view} />)}</ul>
    </section>
  )
}

"use client"

import { useT } from "@lib/i18n/client"
import type { CatalogItem } from "@lib/util/catalog"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import QuickAdd from "@modules/products/components/quick-add"
import Image from "next/image"
import { memo } from "react"
import PhotoMark from "@modules/common/components/photo-mark"

/** the navy button under each product (Figma "Add to Cart": #0E3A66 on computers, #0B2545 on phones) */
const BTN =
  "flex w-full items-center justify-center gap-1.5 rounded-md bg-[color:var(--cat-ink)] text-[12px] font-semibold text-[color:var(--cat-on-ink,#fff)] transition-colors hover:bg-[color:var(--cat-link)] disabled:opacity-70 h-11 small:h-10 small:gap-2 small:rounded-xl small:bg-[color:var(--cat-ink2)] small:text-[16px]"

function Buy({ item, className = BTN }: { item: CatalogItem; className?: string }) {
  const t = useT()
  if (!item.inStock) {
    return (
      <button type="button" disabled className={className}>
        {t("Sold out", "স্টক শেষ")}
      </button>
    )
  }
  if (item.variantId) {
    return <QuickAdd variantId={item.variantId} title={item.title} className={className} iconSize={14} label={<><span className="small:hidden">{t("Add to cart", "ব্যাগে নিন")}</span><span className="max-small:hidden">{t("Add to Cart", "ব্যাগে যোগ করুন")}</span></>} bag />
  }
  // several sizes or colours: pick one on the product page
  return (
    <LocalizedClientLink href={`/products/${item.handle}`} className={className}>
      {t("Choose options", "অপশন বাছুন")}
    </LocalizedClientLink>
  )
}

/** A product as the Figma card: white photo tile, the name, the price with the old one crossed out, and the button. */
// memo: a filter tick re-renders the catalogue, but a card's `item` is the same object, so up to 300 cards no longer redraw each time
export const CatalogCard = memo(function CatalogCard({ item, eager, first, mark }: { item: CatalogItem; eager?: boolean; /** the first two cards of the page: their photo is the largest thing on a phone, so it is fetched first */ first?: boolean; mark?: boolean }) {
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-[10px] bg-white small:overflow-visible small:rounded-none small:bg-transparent" data-product-card data-track-item={item.track}>
      <LocalizedClientLink href={`/products/${item.handle}`} className="group flex flex-1 flex-col" title={item.title}>
        <span className="relative block aspect-square bg-blk-photo small:aspect-[183/182] small:rounded-3xl small:border small:border-[color:var(--cat-line)] small:transition-shadow small:group-hover:shadow-[0_10px_24px_rgba(14,58,102,0.12)]">
          {item.thumbnail && (
            <span className="absolute inset-[4%] small:inset-[5%]">
              <Image
                src={item.thumbnail}
                alt={item.title}
                fill
                loading={eager ? "eager" : undefined}
                fetchPriority={first ? "high" : undefined}
                sizes="(max-width: 1024px) 33vw, 250px"
                className="object-contain mix-blend-multiply transition-transform duration-500 group-hover:scale-[1.04]"
              />
            </span>
          )}
          {item.thumbnail && mark && <PhotoMark />}
        </span>
        <span className="mx-1.5 mt-1.5 block truncate text-[12px] font-medium leading-[19px] text-[color:var(--cat-ink)] small:mx-0 small:mt-2.5 small:line-clamp-2 small:h-[42px] small:whitespace-normal small:text-[16px] small:leading-[21px]">
          {item.title}
        </span>
        <span className="mx-1.5 mt-0.5 flex flex-col small:mx-0 small:mt-2 small:flex-row small:items-baseline small:gap-2.5">
          <span className="text-[16px] font-bold leading-6 text-[color:var(--cat-ink2)] small:text-[24px] small:leading-8 small:text-[color:var(--cat-ink)]">{item.price}</span>
          <span className="min-h-[18px] text-[12px] leading-[18px] text-[color:var(--cat-muted)] line-through small:text-[16px] small:font-medium">{item.original}</span>
        </span>
      </LocalizedClientLink>
      <div className="mx-2 mb-2 mt-1.5 small:mx-0 small:mb-0 small:mt-2.5">
        <Buy item={item} />
      </div>
    </div>
  )
})

/**
 * Computers: a product far below the screen, as a plain link with its name and price, exactly as tall as the card that takes its place
 * when the shopper comes near (a card is 6 KB of HTML, and a category has up to 300). Search engines and a browser without JavaScript
 * still get a link to every product. 142px = everything in `CatalogCard` under the square photo from 1024px (gaps 10 + 8 + 10, name 42,
 * price 32, button 40): change them together.
 */
export function CatalogStub({ item }: { item: CatalogItem }) {
  return (
    <LocalizedClientLink href={`/products/${item.handle}`} className="block h-0 pb-[calc(99.45%+142px)] text-[16px] text-[color:var(--cat-ink)]">
      {item.title} {item.price}
    </LocalizedClientLink>
  )
}

/** Computers, list view: one product per row. */
export const CatalogRow = memo(function CatalogRow({ item }: { item: CatalogItem }) {
  return (
    <div className="flex items-center gap-5 rounded-3xl border border-[color:var(--cat-line)] bg-white p-3 pr-5" data-product-card data-track-item={item.track}>
      <LocalizedClientLink href={`/products/${item.handle}`} className="relative h-[120px] w-[120px] shrink-0 overflow-hidden rounded-2xl bg-blk-photo" title={item.title}>
        {item.thumbnail && <Image src={item.thumbnail} alt={item.title} fill sizes="120px" className="object-contain mix-blend-multiply" />}
      </LocalizedClientLink>
      <div className="min-w-0 flex-1">
        {item.brand && <p className="text-[12px] font-bold uppercase tracking-wide text-[color:var(--cat-muted)]">{item.brand.title}</p>}
        <LocalizedClientLink href={`/products/${item.handle}`} className="mt-0.5 line-clamp-2 text-[18px] font-medium leading-6 text-[color:var(--cat-ink)] hover:underline">
          {item.title}
        </LocalizedClientLink>
        <p className="mt-1.5 flex items-baseline gap-2.5">
          <span className="text-[24px] font-bold text-[color:var(--cat-ink)]">{item.price}</span>
          {item.original && <span className="text-[16px] font-medium text-[color:var(--cat-muted)] line-through">{item.original}</span>}
        </p>
      </div>
      <div className="w-[200px] shrink-0">
        <Buy item={item} />
      </div>
    </div>
  )
})

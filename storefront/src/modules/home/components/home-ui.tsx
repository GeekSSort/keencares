import { themeFor } from "@lib/util/category-theme"
import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import QuickAdd from "@modules/products/components/quick-add"
import Image from "next/image"
import type { FigmaProduct } from "../figma-content"

// The home page's shared look (Figma "KeenCares — Home (Desktop 1440)"): the navbar's 24px sides, 56/64 Asap Condensed headings,
// outline pill buttons and chips with a 1.5px border, and dark green #0F3A22 for the solid ones.

export const WRAP = "mx-auto w-full max-w-[1440px] px-4 xsmall:px-6"
/** a section: no top padding, 40px below (sections sit 40px apart) */
export const SECTION = "kc-light pb-10 text-[#10261a]"
export const H2 = "kc-head text-[26px] leading-[30px] tracking-[-0.6px] text-[#10261a] small:text-[56px] small:leading-[64px]"
export const OUTLINE =
  "inline-flex h-[51px] shrink-0 items-center justify-center gap-2.5 rounded-full border-[1.5px] border-[#1a2b21] bg-white px-7 text-[17px] font-semibold leading-6 text-[#10261a] transition-colors hover:bg-[#0f3a22] hover:text-white"
/** a filter or tab chip */
export const chip = (on: boolean) =>
  `inline-flex h-10 shrink-0 items-center rounded-full border-[1.5px] px-4 text-[14px] font-semibold leading-6 transition-colors small:h-[45px] small:px-[22px] small:text-[17px] ${
    on ? "border-[#0f3a22] bg-[#0f3a22] text-white" : "border-[#1a2b21] bg-white text-[#10261a] hover:bg-[#edf3df]"
  }`

/** phones: "View all →" beside a section heading (wide screens keep their own buttons) */
export const VIEW_ALL = "inline-flex shrink-0 items-center gap-1 text-[14px] font-semibold text-[#0f3a22] small:hidden"

export const ArrowRight = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
)

/** What a home product card needs, worked out on the server so the card also works inside client components. */
export type CardData = {
  id: string
  handle: string
  title: string
  thumbnail: string | null
  price: string | null
  /** the crossed-out price, only on a sale */
  original: string | null
  priceNumber: number
  variantId: string | null
  soldOut: boolean
  tint: string
  categories: string[]
  created: number
  /** a picture exported from Figma, already framed: shown as it is, not blended */
  art?: boolean
  /** where the card links when not to its product page (a designed product the shop does not carry) */
  href?: string
  /** the product's reviews (phones show the stars when there are any) */
  rating?: { average: number; count: number } | null
}

/** the sale as a percentage, worked out from the two prices; 0 when there is no sale */
export const percentOff = (price: number, original: string | null) => {
  const was = original ? Number(original.replace(/[^0-9.]/g, "")) : 0
  return was > price && price > 0 ? Math.round(((was - price) / was) * 100) : 0
}

/** A Figma product as a card; `variants` maps a handle to its variant when the product is in this shop (then Add works). */
export const figmaCard = (p: FigmaProduct, i: number, variants: Record<string, string>): CardData => ({
  id: `figma-${p.handle}-${i}`,
  handle: p.handle,
  title: p.title,
  thumbnail: p.image,
  price: p.price,
  original: p.old,
  priceNumber: Number(p.price.replace(/[^0-9.]/g, "")) || 0,
  variantId: variants[p.handle] ?? null,
  soldOut: false,
  tint: p.tint,
  categories: p.groups ?? [],
  created: -i,
  art: true,
})

export const isSoldOut = (p: HttpTypes.StoreProduct) =>
  !!p.variants?.length && p.variants.every((v: any) => v.manage_inventory && !v.allow_backorder && (v.inventory_quantity ?? 0) <= 0)

export function toCard(p: HttpTypes.StoreProduct): CardData {
  const price = getProductPrice({ product: p }).cheapestPrice
  const soldOut = isSoldOut(p)
  return {
    id: p.id,
    handle: p.handle,
    title: p.title,
    thumbnail: p.thumbnail || p.images?.[0]?.url || null,
    price: price?.calculated_price ?? null,
    original: price?.price_type === "sale" ? price.original_price : null,
    priceNumber: price?.calculated_price_number ?? 0,
    variantId: p.variants?.length === 1 && !soldOut ? p.variants[0].id : null,
    soldOut,
    tint: themeFor(p.categories?.[0]?.handle).tint,
    categories: (p.categories ?? []).flatMap((c) => [c.handle, (c as any).parent_category?.handle].filter(Boolean) as string[]),
    created: p.created_at ? new Date(p.created_at).getTime() : 0,
  }
}

const ADD =
  "inline-flex h-10 items-center gap-1.5 rounded-full bg-[#0f3a22] pl-4 pr-[18px] text-[16px] font-semibold leading-6 text-white shadow-[0_4px_10px_rgba(0,0,0,0.12)] transition-colors hover:bg-blk-green disabled:opacity-80"

/** The product card of Top Products and All products: a tinted photo with an Add button on its corner, the name, the price. */
export function HomeCard({ card, eager = false, soldOutLabel, addLabel = "Add to bag", viewLabel = "View", offLabel = "OFF" }: { card: CardData; eager?: boolean; soldOutLabel: string; addLabel?: string; viewLabel?: string; offLabel?: string }) {
  const off = percentOff(card.priceNumber, card.original)
  // phones: a compact white card with a full-width button; wide screens: the Figma card (the phone-only pieces are small:hidden)
  const phoneBtn = "flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#0f3a22] text-[14px] font-semibold text-white transition-colors active:bg-blk-green disabled:opacity-80"
  return (
    <div className="group relative flex h-full w-full min-w-0 flex-col max-small:overflow-hidden max-small:rounded-2xl max-small:border max-small:border-[#10261a]/10 max-small:bg-white" data-product-card>
      <LocalizedClientLink href={card.href ?? `/products/${card.handle}`} className="flex h-full flex-col" title={card.title}>
        <div className="relative aspect-[253/250] shrink-0 overflow-hidden rounded-3xl transition-transform duration-300 group-hover:-translate-y-1 max-small:aspect-[1/0.95] max-small:rounded-none max-small:!bg-[#F4F5F2] max-small:group-hover:translate-y-0" style={{ background: card.tint }}>
          {card.thumbnail && (
            <span className="absolute inset-x-[5.5%] bottom-[14.4%] top-[13.6%] max-small:inset-[8%]">
              <Image
                src={card.thumbnail}
                alt={card.title}
                fill
                loading={eager ? "eager" : undefined}
                fetchPriority={eager ? "high" : undefined}
                sizes="(max-width: 1024px) 45vw, 260px"
                className={`${card.art ? "object-cover max-small:object-contain" : "object-contain mix-blend-multiply"} transition-transform duration-500 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06]`}
              />
            </span>
          )}
          {card.soldOut && <span className="absolute left-3 top-3 rounded-full bg-[#0f3a22] px-3 py-0.5 text-[14px] font-semibold text-white">{soldOutLabel}</span>}
        </div>
        <h3 className="mt-2.5 line-clamp-2 h-12 text-[15px] leading-6 text-[#10261a] small:text-[17px] max-small:mx-3 max-small:h-10 max-small:text-[14px] max-small:font-semibold max-small:leading-5">{card.title}</h3>
        {card.rating && card.rating.count > 0 && (
          <p className="mx-3 mt-1 flex items-center gap-1 text-[12px] leading-4 text-[#10261a]/70 small:hidden">
            <span aria-hidden className="text-[#F5A524]">★</span>
            <b className="font-semibold text-[#10261a]">{card.rating.average.toFixed(1)}</b>
            <span>({card.rating.count})</span>
          </p>
        )}
        {card.price && (
          <p className="mt-2.5 flex items-baseline gap-2.5 whitespace-nowrap max-small:mx-3 max-small:mt-1.5 max-small:items-center max-small:gap-1.5">
            <span className="text-[20px] font-bold leading-7 small:text-[22px] max-small:text-[16px] max-small:leading-6">{card.price}</span>
            {card.original && <span className="truncate text-[15px] leading-5 text-[#8a938d] max-small:text-[12px] max-small:line-through">{card.original}</span>}
            {off > 0 && <span className="ml-auto shrink-0 rounded-full bg-[#E6F4D7] px-1.5 py-0.5 text-[11px] font-bold leading-4 text-[#0f3a22] small:hidden">{off}% {offLabel}</span>}
          </p>
        )}
      </LocalizedClientLink>
      {(card.variantId || card.art) && (
        <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[253/250] max-small:hidden">
          <div className="pointer-events-auto absolute bottom-3 right-3">
            {card.variantId ? (
              <QuickAdd variantId={card.variantId} title={card.title} className={ADD} />
            ) : (
              // a Figma product that is not in this shop: Add opens its page
              <LocalizedClientLink href={card.href ?? `/products/${card.handle}`} className={ADD} aria-label={`Add ${card.title}`}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
                Add
              </LocalizedClientLink>
            )}
          </div>
        </div>
      )}
      {/* phones: a full-width button at the foot of the card */}
      <div className="mx-3 mb-3 mt-2.5 small:hidden">
        {card.variantId ? (
          <QuickAdd variantId={card.variantId} title={card.title} className={phoneBtn} label={addLabel} bag />
        ) : (
          <LocalizedClientLink href={card.href ?? `/products/${card.handle}`} className={phoneBtn}>
            {card.soldOut ? soldOutLabel : viewLabel}
          </LocalizedClientLink>
        )}
      </div>
    </div>
  )
}

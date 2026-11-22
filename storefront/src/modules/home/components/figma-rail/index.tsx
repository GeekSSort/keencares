import { getT } from "@lib/i18n/server"
import Carousel from "@modules/common/components/carousel"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import QuickAdd from "@modules/products/components/quick-add"
import Image from "next/image"
import type { HomeItem } from "../../figma-sync"
import { ArrowRight, CardData, H2, HomeCard, VIEW_ALL, WRAP } from "../home-ui"

/** a rail product as the home card, for the phone row */
const asCard = (p: HomeItem, i: number): CardData => ({
  id: `${p.handle}-${i}`,
  handle: p.handle,
  title: p.title,
  thumbnail: p.image || null,
  price: p.price || null,
  original: p.old,
  priceNumber: Number((p.price || "").replace(/[^0-9.]/g, "")) || 0,
  variantId: p.variantId,
  soldOut: false,
  tint: p.tint,
  categories: [],
  created: 0,
  art: !p.real,
  href: p.href,
  rating: p.rating ?? null,
})

const ADD =
  "kc-light inline-flex h-11 items-center gap-1.5 rounded-full bg-[#10201a] px-4 text-[14px] font-bold leading-[21px] text-white shadow-[3px_3px_0_rgba(16,32,26,0.25)] transition-colors hover:bg-blk-green disabled:opacity-80"

/**
 * "Supplements rail" / "Beauty rail" exactly as the Figma frames: a heading with arrows, the designed products in a sliding row, and
 * "See all". A product from the shop (`real`) adds to the bag; a designed one the shop does not carry opens its page.
 */
export default async function FigmaRail({ title, href, seeAll, products }: { title: string; href: string; seeAll: string; products: HomeItem[] }) {
  if (!products.length) return null
  const t = await getT()
  return (
    <section className="kc-light pb-10 text-[#10201a]" aria-label={title}>
      <div className={WRAP}>
        {/* phones: the heading with "View all", then a swipe row of the compact cards */}
        <div className="small:hidden">
          <div className="flex items-center justify-between gap-3">
            <h2 className={H2}>{title}</h2>
            <LocalizedClientLink href={href} className={VIEW_ALL}>
              {t("View all", "সব দেখুন")} <ArrowRight size={16} />
            </LocalizedClientLink>
          </div>
          <ul className="no-scrollbar -mx-4 mt-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 xsmall:-mx-6 xsmall:scroll-px-6 xsmall:px-6">
            {products.map((p, i) => (
              <li key={p.handle + i} className="flex w-[46%] shrink-0 snap-start xsmall:w-[31%]">
                <HomeCard card={asCard(p, i)} soldOutLabel={t("Sold out", "স্টক শেষ")} addLabel={t("Add to bag", "ব্যাগে যোগ করুন")} viewLabel={t("View", "দেখুন")} offLabel={t("OFF", "ছাড়")} />
              </li>
            ))}
          </ul>
        </div>
        {/* wide screens: the Figma rail, unchanged */}
        <div className="max-small:hidden">
        <Carousel label={title} header={<h2 className={H2} style={{ paddingBottom: 23 }}>{title}</h2>}>
          {products.map((p, i) => {
            const variantId = p.variantId
            return (
              <li key={p.handle + i} className="flex w-[62%] shrink-0 snap-start xsmall:w-[40%] small:w-[calc((100%-3*1.5rem)/4)] medium:w-[calc((100%-4*1.5rem)/5)]">
                <div className="group relative flex w-full flex-col" data-product-card>
                  <LocalizedClientLink href={p.href ?? `/products/${p.handle}`} className="flex h-full flex-col" title={p.title}>
                    <div className="relative aspect-square overflow-hidden rounded-[26px] border-2 border-transparent transition-all duration-300 group-hover:-translate-y-1 group-hover:border-blk-ink group-hover:shadow-[5px_5px_0_rgb(var(--kc-shadow))]" style={{ background: p.tint }}>
                      <span className="absolute inset-[14.1%]">
                        <Image src={p.image} alt={p.title} fill sizes="180px" className={`${p.real ? "bg-white object-contain" : "object-cover"} transition-transform duration-500 group-hover:scale-[1.05]`} />
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col gap-2 pr-1 pt-3">
                      <p className="h-[18px] truncate text-[12px] font-bold uppercase leading-[18px] tracking-[0.3px] text-[#10201a]/70">{p.brand || " "}</p>
                      <h3 className="line-clamp-2 text-[16px] font-medium leading-[21px]" style={{ height: 42 }}>{p.title}</h3>
                      <p className="flex items-baseline gap-2 whitespace-nowrap">
                        <span className="text-[18px] font-bold leading-[27px]">{p.price}</span>
                        {p.old && <span className="text-[14px] leading-[21px] text-[#10201a]/70 line-through">{p.old}</span>}
                      </p>
                    </div>
                  </LocalizedClientLink>
                  <div className="pointer-events-none absolute inset-x-0 top-0 aspect-square">
                    <div className="pointer-events-auto absolute bottom-2.5 right-2.5">
                      {variantId ? (
                        <QuickAdd variantId={variantId} title={p.title} className={ADD} />
                      ) : (
                        <LocalizedClientLink href={p.href ?? `/products/${p.handle}`} className={ADD} aria-label={t(`Add ${p.title}`, `${p.title} যোগ করুন`)}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden><path d="M12 5v14M5 12h14" /></svg>
                          {t("Add", "যোগ")}
                        </LocalizedClientLink>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            )
          })}
        </Carousel>
        <div className="mt-6 flex justify-center">
          <LocalizedClientLink href={href} className="inline-flex h-12 items-center justify-center gap-2 rounded-full border-2 border-[#10201a] px-8 text-[16px] font-bold text-[#10201a] transition-colors hover:bg-[#10201a] hover:text-white">
            {seeAll} <span aria-hidden>→</span>
          </LocalizedClientLink>
        </div>
        </div>
      </div>
    </section>
  )
}

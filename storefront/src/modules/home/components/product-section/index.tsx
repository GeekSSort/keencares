import { getT } from "@lib/i18n/server"
import { HttpTypes } from "@medusajs/types"
import Carousel from "@modules/common/components/carousel"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { pillClass } from "@modules/common/components/pill"
import SectionHeading from "@modules/common/components/section-heading"
import { SectionHead } from "@modules/mobile/list"
import ProductPreview from "@modules/products/components/product-preview"

/**
 * A category shelf on the home page: one swipe row (`Carousel`, arrows from 1024px). It used to draw every card twice, a phone row and a
 * computer row, and hide one of them with CSS; the cards are now drawn once, which halves the shelf's share of the page's HTML.
 */
export default async function ProductSection({
  title,
  subtitle,
  href,
  products,
  listId,
}: {
  title: string
  subtitle?: string
  href?: string
  products: HttpTypes.StoreProduct[]
  /** the list's id in the analytics (plan 8.6), the same in both languages */
  listId?: string
}) {
  if (!products.length) return null
  const t = await getT()

  return (
    <section className="scroll-mt-40" data-track-list={listId} data-track-list-name={listId}>
      <div className="kc-screen content-wide py-7 small:py-6">
        <Carousel
          label={title}
          compact
          header={
            <>
              {/* phones: the small heading; the Carousel's own bottom margin is taken back so the row sits as close as before */}
              <div className="-mb-7 small:hidden"><SectionHead title={title} /></div>
              <div className="hidden small:block">
                <SectionHeading>{title}</SectionHeading>
                {subtitle && <p className="mt-3 text-[18px] font-medium text-blk-ink/70">{subtitle}</p>}
              </div>
            </>
          }
        >
          {products.map((p) => (
            <li key={p.id} className="flex w-[44%] shrink-0 snap-start xsmall:w-[38%] small:w-[calc((100%-3*1.5rem)/4)] medium:w-[calc((100%-4*1.5rem)/5)]">
              <ProductPreview product={p} hoverAdd />
            </li>
          ))}
        </Carousel>
        {/* "See all" sits under the products, not in the heading */}
        {href && (
          <div className="mt-6 flex justify-center small:mt-[clamp(16px,4vh,48px)]">
            <LocalizedClientLink
              href={href}
              className={pillClass({
                variant: "outline",
                size: "2xl",
                className: "w-full gap-3 bg-white transition-colors hover:bg-blk-ink hover:text-white active:scale-[0.99] active:bg-blk-ink active:text-white small:w-auto",
              })}
            >
              {t(`See all ${title.toLowerCase()}`, "সব দেখুন")} <span aria-hidden>→</span>
            </LocalizedClientLink>
          </div>
        )}
      </div>
    </section>
  )
}

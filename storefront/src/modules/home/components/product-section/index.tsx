import { getT } from "@lib/i18n/server"
import { HttpTypes } from "@medusajs/types"
import Carousel from "@modules/common/components/carousel"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { pillClass } from "@modules/common/components/pill"
import SectionHeading from "@modules/common/components/section-heading"
import { SectionHead } from "@modules/mobile/list"
import ProductPreview from "@modules/products/components/product-preview"

export default async function ProductSection({
  id,
  title,
  subtitle,
  href,
  products,
  tone = "light",
  layout = "grid",
  autoplay = false,
}: {
  id?: string
  title: string
  subtitle?: string
  href?: string
  products: HttpTypes.StoreProduct[]
  tone?: "light" | "dark"
  layout?: "grid" | "carousel"
  autoplay?: boolean
}) {
  if (!products.length) return null
  const t = await getT()
  const dark = tone === "dark"

  const header = (
    <div className="flex items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        {dark ? <h2 className="kc-shout text-[44px] leading-none text-white small:fs-[96]">{title}</h2> : <SectionHeading>{title}</SectionHeading>}
        {subtitle && (
          <p className={`mt-3 text-[16px] small:text-[18px] font-medium ${dark ? "text-white/70" : "text-blk-ink/70"}`}>{subtitle}</p>
        )}
      </div>
    </div>
  )

  // "See all" sits under the products, not in the heading
  const seeAll = (onDark: boolean) => href && (
    <div className="mt-6 flex justify-center small:mt-[clamp(16px,4vh,48px)]">
      <LocalizedClientLink
        href={href}
        className={pillClass({
          variant: "outline",
          size: "2xl",
          className: `w-full gap-3 transition-colors active:scale-[0.99] small:w-auto ${
            onDark ? "!border-blk-lime !text-blk-lime hover:bg-blk-lime hover:!text-blk-ink" : "bg-white hover:bg-blk-ink hover:text-white active:bg-blk-ink active:text-white"
          }`,
        })}
      >
        {t(`See all ${title.toLowerCase()}`, "সব দেখুন")} <span aria-hidden>→</span>
      </LocalizedClientLink>
    </div>
  )

  const phoneCards = products.map((p) => (
    <li key={p.id} className="flex w-[44%] shrink-0 snap-start xsmall:w-[38%]">
      <ProductPreview product={p} hoverAdd />
    </li>
  ))
  const phone = (
    <div className="small:hidden">
      <SectionHead title={title} />
      {autoplay ? (
        <Carousel label={title} tone={tone} autoplay>{phoneCards}</Carousel>
      ) : (
        <ul className="-mx-4 px-4 xsmall:-mx-6 xsmall:px-6 scroll-px-4 xsmall:scroll-px-6 flex gap-3 overflow-x-auto no-scrollbar snap-x">{phoneCards}</ul>
      )}
      {seeAll(false)}
    </div>
  )
  const deskWrap = (inner: React.ReactNode, foot?: React.ReactNode) => (
    <div className={`kc-screen hidden small:flex small:py-6 ${dark ? "kc-light bg-blk-ink" : ""}`}>
      <div className="content-wide">{inner}{foot}</div>
    </div>
  )

  // Desktop shows 5 per row: only show complete rows to avoid ragged grids
  const shown = products.length > 5 ? products.slice(0, Math.floor(products.length / 5) * 5) : products

  return (
    <section id={id} className="scroll-mt-40">
      <div className="content-container py-7 small:hidden">{phone}</div>
      {layout === "carousel"
        ? deskWrap(
            <Carousel label={title} tone={tone} header={header} autoplay={autoplay}>
              {products.map((p) => (
                <li
                  key={p.id}
                  className={`flex snap-start shrink-0 w-[62%] xsmall:w-[40%] small:w-[calc((100%-3*1.5rem)/4)] medium:w-[calc((100%-4*1.5rem)/5)] ${
                    dark ? "rounded-[30px] bg-white p-2.5 pb-4" : ""
                  }`}
                >
                  <ProductPreview product={p} hoverAdd />
                </li>
              ))}
            </Carousel>,
            seeAll(dark)
          )
        : deskWrap(
            <>
              <div className="mb-9">{header}</div>
              <ul className="grid grid-cols-4 medium:grid-cols-5 gap-6">
                {shown.map((p) => (
                  <li key={p.id} className="flex">
                    <ProductPreview product={p} hoverAdd />
                  </li>
                ))}
              </ul>
            </>,
            seeAll(dark)
          )}
    </section>
  )
}

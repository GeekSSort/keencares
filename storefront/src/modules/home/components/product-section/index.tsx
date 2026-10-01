import { HttpTypes } from "@medusajs/types"
import Carousel from "@modules/common/components/carousel"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { SectionHead } from "@modules/mobile/list"
import ProductPreview from "@modules/products/components/product-preview"

export default function ProductSection({
  id,
  title,
  subtitle,
  href,
  products,
  tone = "light",
  layout = "grid",
}: {
  id?: string
  title: string
  subtitle?: string
  href?: string
  products: HttpTypes.StoreProduct[]
  tone?: "light" | "dark"
  layout?: "grid" | "carousel"
}) {
  if (!products.length) return null
  const dark = tone === "dark"

  const header = (
    <div className="flex items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h2 className={`kc-shout text-[52px] small:text-[88px] ${dark ? "text-white" : "text-blk-ink"}`}>{title}</h2>
        {subtitle && (
          <p className={`mt-3 text-[16px] small:text-[18px] font-medium ${dark ? "text-white/70" : "text-blk-ink/60"}`}>{subtitle}</p>
        )}
      </div>
      {href && (
        <LocalizedClientLink
          href={href}
          className={`mb-1 inline-flex h-11 shrink-0 items-center gap-2 rounded-full border-2 px-5 text-[15px] font-bold transition-colors ${
            dark
              ? "border-blk-lime text-blk-lime hover:bg-blk-lime hover:text-blk-ink"
              : "border-blk-ink text-blk-ink hover:bg-blk-ink hover:text-white"
          }`}
        >
          See all <span aria-hidden>→</span>
        </LocalizedClientLink>
      )}
    </div>
  )

  const phone = (
    <div className="small:hidden">
      <SectionHead title={title} href={href} />
      <ul className="-mx-4 px-4 xsmall:-mx-6 xsmall:px-6 scroll-px-4 xsmall:scroll-px-6 flex gap-3 overflow-x-auto no-scrollbar snap-x">
        {products.map((p) => (
          <li key={p.id} className="flex w-[44%] shrink-0 snap-start xsmall:w-[38%]">
            <ProductPreview product={p} />
          </li>
        ))}
      </ul>
    </div>
  )
  const deskWrap = (inner: React.ReactNode) => (
    <div className={`hidden small:block py-24 ${dark ? "kc-light bg-blk-ink" : ""}`}>
      <div className="content-container">{inner}</div>
    </div>
  )

  // Desktop shows 5 per row: only show complete rows to avoid ragged grids
  const shown = products.length > 5 ? products.slice(0, Math.floor(products.length / 5) * 5) : products

  return (
    <section id={id} className="scroll-mt-40">
      <div className="content-container py-7 small:hidden">{phone}</div>
      {layout === "carousel"
        ? deskWrap(
            <Carousel label={title} tone={tone} header={header}>
              {products.map((p) => (
                <li
                  key={p.id}
                  className={`flex snap-start shrink-0 w-[62%] xsmall:w-[40%] small:w-[calc((100%-3*1.5rem)/4)] medium:w-[calc((100%-4*1.5rem)/5)] ${
                    dark ? "rounded-[30px] bg-white p-2.5 pb-4" : ""
                  }`}
                >
                  <ProductPreview product={p} />
                </li>
              ))}
            </Carousel>
          )
        : deskWrap(
            <>
              <div className="mb-9">{header}</div>
              <ul className="grid grid-cols-4 medium:grid-cols-5 gap-6">
                {shown.map((p) => (
                  <li key={p.id} className="flex">
                    <ProductPreview product={p} />
                  </li>
                ))}
              </ul>
            </>
          )}
    </section>
  )
}

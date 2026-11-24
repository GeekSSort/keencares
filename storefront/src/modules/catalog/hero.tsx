import { getT } from "@lib/i18n/server"
import Breadcrumbs, { type Crumb } from "@modules/common/components/breadcrumbs"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

/**
 * The band at the top of a category page (the same job as the Winter hero, in the category's own colour): the way back, the big
 * title, what the category is, how many products it has, today's biggest saving, and a few of its products on the right.
 * Winter keeps its own hero (snow, Figma pictures); every plain category uses this one.
 */
export default async function CatalogHero({
  countryCode,
  crumbs,
  title,
  blurb,
  count,
  sale,
  images,
  bg,
  fg,
  links = [],
}: {
  countryCode: string
  crumbs: Crumb[]
  title: string
  blurb?: string | null
  count: number
  /** the biggest saving on the page, in percent; the badge is left out at 0 */
  sale: number
  /** photos of a few of the products (the first three are drawn) */
  images: { src: string; alt: string }[]
  /** the band's colour and the text colour that reads on it */
  bg: string
  fg: string
  /** other pages to go to from here (a category's sub-categories) */
  links?: { href: string; label: string }[]
}) {
  const t = await getT()
  const shown = images.slice(0, 3)
  return (
    <section className="border-b border-blk-ink/15" style={{ background: bg, color: fg }}>
      <div className="content-container grid items-center gap-6 py-6 small:grid-cols-[minmax(0,1fr)_auto] small:gap-10 small:py-12">
        <div className="min-w-0">
          <Breadcrumbs schema={false} className="mb-2 !text-inherit small:mb-4 [&_[aria-current]]:!text-inherit [&_a:hover]:!text-inherit [&_ol]:max-small:justify-start" countryCode={countryCode} items={crumbs} />
          {/* the phone's title is the page's one <h1>; on a computer it is the same title, bigger */}
          <h1 className="kc-head text-[40px] leading-[1] motion-safe:animate-kc-fade-up small:text-[88px]" data-testid="category-page-title">
            {title}
          </h1>
          {blurb && <p className="mt-3 max-w-prose text-[16px] font-medium small:text-[20px]">{blurb}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-2.5 small:mt-6">
            <span className="inline-flex h-9 items-center rounded-full bg-white px-4 text-[14px] font-bold text-blk-ink">
              {t(`${count} ${count === 1 ? "product" : "products"}`, `${count}টি পণ্য`)}
            </span>
            {sale > 0 && (
              <span className="inline-flex h-9 items-center rounded-full bg-blk-lime px-4 text-[14px] font-bold text-blk-ink">
                {t(`Up to ${sale}% off`, `${sale}% পর্যন্ত ছাড়`)}
              </span>
            )}
            {links.map((l) => (
              <LocalizedClientLink key={l.href} href={l.href} className="inline-flex h-11 items-center rounded-full border-[1.5px] border-current px-4 text-[14px] font-semibold small:h-9">
                {l.label}
              </LocalizedClientLink>
            ))}
          </div>
        </div>
        {shown.length > 0 && (
          <div aria-hidden className="hidden items-end small:flex">
            {shown.map((im, i) => (
              <span key={im.src} className={`relative block h-[200px] w-[200px] rounded-full bg-white shadow-[0_10px_30px_rgb(14_40_26/0.12)] ${i ? "-ml-10" : ""}`} style={{ zIndex: shown.length - i }}>
                <Image src={im.src} alt="" fill sizes="200px" className="rounded-full object-contain p-6 mix-blend-multiply" />
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}

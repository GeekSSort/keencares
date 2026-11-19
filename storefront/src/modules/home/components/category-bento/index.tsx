import { getT } from "@lib/i18n/server"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"
import type { FigmaHome } from "../../figma-content"
import { ArrowRight, H2, OUTLINE, SECTION, WRAP } from "../home-ui"

/** "Shop by category" exactly as the Figma frame: nine pastel cards, name, product count and the Figma picture of each. */
export default async function CategoryBento({ categories }: { categories: FigmaHome["categories"] }) {
  if (!categories.length) return null
  const tr = await getT()

  return (
    // phones already get the categories as round icons in their hero, so this grid is for wide screens
    <section className={`${SECTION} max-small:hidden`} aria-label={tr("Shop by category", "ক্যাটাগরি দেখে কিনুন")}>
      <div className={WRAP}>
        <div className="flex items-center justify-between gap-4">
          <h2 className={H2}>{tr("Shop by category", "ক্যাটাগরি দেখে কিনুন")}</h2>
          <LocalizedClientLink href="/categories" className={OUTLINE}>
            {tr("All categories", "সব ক্যাটাগরি")} <ArrowRight />
          </LocalizedClientLink>
        </div>
        <ul className="mt-6 grid grid-cols-3 gap-4">
          {categories.map((c) => (
            <li key={c.handle}>
              <LocalizedClientLink
                href={`/categories/${c.handle}`}
                className="group relative flex h-[236px] overflow-hidden rounded-[28px] px-7 pt-11 text-[#10261a] transition-transform duration-300 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1"
                style={{ background: c.fill }}
              >
                <div className="relative z-10 flex w-[186px] flex-col gap-1.5">
                  <p className="kc-head text-[38px] font-bold leading-[38px] tracking-[-0.2px]">
                    {c.lines.map((l, n) => (
                      <span key={n} className="block">{l}</span>
                    ))}
                  </p>
                  <p className="text-[20px] font-medium leading-6">{c.count}</p>
                </div>
                <span aria-hidden className="absolute left-[47.9%] top-6 h-[170px] w-[190px] transition-transform duration-500 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] group-hover:scale-105">
                  <Image src={c.image} alt="" fill sizes="190px" className="object-contain" />
                </span>
              </LocalizedClientLink>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

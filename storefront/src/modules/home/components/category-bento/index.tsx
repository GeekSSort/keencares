import { themeFor } from "@lib/util/category-theme"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

export type BentoCategory = { name: string; handle: string; count: number; images: string[] }

// Size pattern for the first tiles (then regular). Big tiles give the grid rhythm.
const SPANS = [
  "small:col-span-2 small:row-span-2",
  "small:col-span-2",
  "",
  "",
  "small:col-span-2",
  "",
  "",
  "small:col-span-2",
  "",
]

export default function CategoryBento({ categories }: { categories: BentoCategory[] }) {
  if (!categories.length) return null
  return (
    <section className="py-16 small:py-24">
      <div className="content-container">
        <h2 className="kc-shout text-[56px] small:text-[96px] text-blk-ink">Shop by category</h2>
        <ul className="mt-8 small:mt-12 grid grid-cols-2 small:grid-cols-6 auto-rows-[190px] small:auto-rows-[220px] gap-3 small:gap-4">
          {categories.map((c, i) => {
            const t = themeFor(c.handle)
            const big = i === 0
            return (
              <li key={c.handle} className={`${SPANS[i] || ""} ${i === 0 ? "col-span-2 row-span-2" : ""}`}>
                <LocalizedClientLink
                  href={`/categories/${c.handle}`}
                  className="group relative flex h-full flex-col justify-between overflow-hidden rounded-[28px] border-2 border-blk-ink p-5 small:p-6 transition-transform duration-300 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:rotate-[-0.6deg] hover:shadow-[6px_6px_0_rgb(var(--kc-shadow))]"
                  style={{ background: t.bg, color: t.fg }}
                >
                  <div className="relative z-10">
                    <p className={`kc-shout ${big ? "text-[56px] small:text-[88px]" : "text-[30px] small:text-[40px]"}`}>{c.name}</p>
                    {c.count > 0 && <p className="mt-2 text-[14px] font-semibold opacity-80">{c.count} products</p>}
                  </div>
                  <span className="relative z-10 inline-flex h-10 w-10 items-center justify-center rounded-full bg-blk-ink text-white transition-transform duration-300 group-hover:translate-x-1 group-hover:-rotate-45" aria-hidden>
                    →
                  </span>
                  {/* product photos peeking out of the tile */}
                  {c.images.slice(0, big ? 2 : 1).map((src, n) => (
                    <span
                      key={src + n}
                      className={`absolute rounded-full bg-white/90 transition-transform duration-500 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110 ${
                        big
                          ? n === 0
                            ? "right-[-6%] bottom-[-8%] w-[62%] rotate-[-8deg] group-hover:rotate-0"
                            : "right-[40%] bottom-[18%] w-[30%] rotate-[10deg]"
                          : "right-[-12%] bottom-[-16%] w-[62%] rotate-[-10deg] group-hover:rotate-0"
                      } aspect-square`}
                    >
                      <Image src={src} alt="" fill sizes="(max-width: 1024px) 40vw, 320px" className="rounded-full object-contain p-[14%] mix-blend-multiply" />
                    </span>
                  ))}
                </LocalizedClientLink>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

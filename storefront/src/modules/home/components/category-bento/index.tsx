import { getT } from "@lib/i18n/server"
import { themeFor } from "@lib/util/category-theme"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { SectionHead } from "@modules/mobile/list"
import Image from "next/image"

export type BentoCategory = { name: string; handle: string; count: number; images: string[] }

// Mirrored bento on a 12-col grid (desktop):
//   [ 3 ][   hero 6 x 2   ][ 3 ]
//   [ 3 ][                ][ 3 ]
//   [ 3 ][ 3 ][ 3 ][ 3 ]            <- the rest, in rows that always fill the width
// Fewer than 5 categories: no hero, just even rows. Class names are written out in full so Tailwind sees them.
const SPAN: Record<number, string> = { 12: "small:col-span-12", 6: "small:col-span-6", 4: "small:col-span-4", 3: "small:col-span-3" }
const START: Record<number, string> = { 1: "small:col-start-1", 4: "small:col-start-4", 5: "small:col-start-5", 7: "small:col-start-7", 9: "small:col-start-9", 10: "small:col-start-10" }
const ROW: Record<number, string> = { 1: "small:row-start-1", 2: "small:row-start-2", 3: "small:row-start-3", 4: "small:row-start-4", 5: "small:row-start-5", 6: "small:row-start-6", 7: "small:row-start-7" }
const SIDES = [
  "small:col-start-4 small:col-span-6 small:row-start-1 small:row-span-2", // hero
  "small:col-start-1 small:col-span-3 small:row-start-1",
  "small:col-start-1 small:col-span-3 small:row-start-2",
  "small:col-start-10 small:col-span-3 small:row-start-1",
  "small:col-start-10 small:col-span-3 small:row-start-2",
]

export default async function CategoryBento({ categories }: { categories: BentoCategory[] }) {
  if (!categories.length) return null
  const tr = await getT()
  const n = categories.length
  const hero = n >= 5
  const rest = hero ? n - 5 : n

  const place = (i: number) => {
    if (hero && i < 5) return SIDES[i]
    const k = hero ? i - 5 : i
    const rowLen = Math.min(4, rest - Math.floor(k / 4) * 4)
    const span = 12 / rowLen
    const row = (hero ? 3 : 1) + Math.floor(k / 4)
    return `${SPAN[span]} ${START[1 + (k % 4) * span]} ${ROW[row]}`
  }
  // mobile: two per row, hero full width, an odd last tile stretches
  const mobile = (i: number) => (hero && i === 0 ? "col-span-2 row-span-2" : (hero ? n - 1 : n) % 2 === 1 && i === n - 1 ? "col-span-2" : "")

  return (
    <section className="kc-screen py-7 max-small:hidden small:py-[clamp(24px,5vh,96px)]">
      <div className="content-container w-full small:flex small:flex-1 small:flex-col">
        <div className="small:hidden"><SectionHead title={tr("Shop by category", "ক্যাটাগরি দেখে কিনুন")} href="/categories" action={tr("See all", "সব দেখুন")} /></div>
        <h2 className="hidden small:block kc-shout text-[clamp(52px,10vh,96px)] text-blk-ink">{tr("Shop by category", "ক্যাটাগরি দেখে কিনুন")}</h2>
        <ul className="mt-0 small:mt-[clamp(16px,4vh,48px)] grid grid-cols-2 small:grid-cols-12 auto-rows-[120px] small:flex-1 small:[grid-auto-rows:minmax(120px,1fr)] gap-3 small:gap-4">
          {categories.map((c, i) => {
            const t = themeFor(c.handle)
            const big = hero && i === 0
            return (
              <li key={c.handle} className={`${mobile(i)} ${place(i)}`}>
                <LocalizedClientLink
                  href={`/categories/${c.handle}`}
                  className="group relative flex h-full flex-col justify-between overflow-hidden rounded-2xl small:rounded-[28px] border-2 border-blk-ink p-3.5 small:p-6 transition-transform duration-300 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] hover:-translate-y-1 hover:rotate-[-0.6deg] hover:shadow-[6px_6px_0_rgb(var(--kc-shadow))]"
                  style={{ background: t.bg, color: t.fg }}
                >
                  <div className="relative z-10">
                    <p className={`kc-shout ${big ? "text-[36px] small:text-[80px]" : "text-[20px] small:text-[36px]"}`}>{c.name}</p>
                    {c.count > 0 && <p className="mt-1 text-[14px] small:mt-2 small:text-[14px] font-semibold">{tr(`${c.count} products`, `${c.count}টি পণ্য`)}</p>}
                  </div>
                  <span className="relative z-10 hidden h-10 w-10 small:inline-flex items-center justify-center rounded-full bg-blk-ink text-white transition-transform duration-300 group-hover:translate-x-1 group-hover:-rotate-45" aria-hidden>
                    →
                  </span>
                  {/* product photos peeking out of the tile */}
                  {c.images.slice(0, big ? 2 : 1).map((src, k) => (
                    <span
                      key={src + k}
                      className={`absolute aspect-square rounded-full bg-white/90 transition-transform duration-500 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] group-hover:scale-110 ${
                        big
                          ? k === 0
                            ? "right-[-4%] bottom-[-10%] w-[46%] rotate-[-8deg] group-hover:rotate-0 small:w-[52%]"
                            : "right-[38%] bottom-[16%] w-[26%] rotate-[10deg] small:w-[24%]"
                          : "right-[-12%] bottom-[-16%] w-[104px] rotate-[-10deg] group-hover:rotate-0 small:w-[50%]"
                      }`}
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

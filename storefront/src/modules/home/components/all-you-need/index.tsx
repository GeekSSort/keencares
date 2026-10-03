import { themeFor } from "@lib/util/category-theme"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { SectionHead } from "@modules/mobile/list"
import Image from "next/image"

export type NeedTile = { name: string; href: string; handle?: string; count?: number; images: string[] }

// up to three product photos as white cards fanned out in the tile: two behind, one in front.
// Cards, not multiply-blended cut-outs: overlapping blended photos turn muddy.
const SPOTS = [
  "left-1/2 bottom-[7%] z-10 w-[60%] -translate-x-1/2 group-hover:-translate-y-1.5",
  "left-[5%] top-[9%] w-[46%] -rotate-[8deg] group-hover:-translate-x-1 group-hover:-rotate-[12deg]",
  "right-[5%] top-[9%] w-[46%] rotate-[8deg] group-hover:translate-x-1 group-hover:rotate-[12deg]",
]

/** "All you need": equal square tiles, one per category, in the category's tint with its products inside. */
export default function AllYouNeed({ tiles, title = "All you need" }: { tiles: NeedTile[]; title?: string }) {
  if (!tiles.length) return null
  return (
    <section className="py-7 small:py-24">
      <div className="content-container">
        <div className="small:hidden"><SectionHead title={title} href="/categories" /></div>
        <h2 className="kc-shout hidden text-[96px] text-blk-ink small:block">{title}</h2>
        <ul className="grid grid-cols-3 gap-x-3 gap-y-4 small:mt-12 small:flex small:flex-wrap small:justify-center small:gap-x-4 small:gap-y-8">
          {tiles.map((t, i) => {
            const theme = themeFor(t.handle)
            const photos = t.images.slice(0, 3)
            return (
              <li key={t.href} className="min-w-0 motion-safe:animate-kc-fade-up small:w-[calc((100%-4rem)/5)]" style={{ animationDelay: `${i * 40}ms` }}>
                <LocalizedClientLink href={t.href} className="group block">
                  <span
                    className="relative block aspect-square overflow-hidden rounded-2xl border-2 border-blk-ink transition-all duration-300 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] group-hover:-translate-y-1 group-hover:shadow-[4px_4px_0_rgb(var(--kc-shadow))] group-active:scale-[0.97] small:rounded-[28px]"
                    style={{ background: theme.tint }}
                  >
                    {photos.map((src, k) => (
                      <span key={src + k} className={`absolute aspect-square overflow-hidden rounded-lg border-2 border-blk-ink bg-[#fff] transition-transform small:rounded-2xl duration-500 [transition-timing-function:cubic-bezier(0.16,1,0.3,1)] ${photos.length === 1 ? "inset-[10%]" : SPOTS[k]}`}>
                        <Image src={src} alt="" fill sizes="(max-width: 1024px) 30vw, 200px" className="object-contain p-[6%]" />
                      </span>
                    ))}
                  </span>
                  <span className="mt-2 block text-center text-[13px] font-bold leading-tight text-blk-ink small:mt-3 small:text-[17px]">{t.name}</span>
                  {!!t.count && <span className="mt-0.5 hidden text-center text-[13px] font-semibold text-blk-ink/70 small:block">{t.count} products</span>}
                </LocalizedClientLink>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}

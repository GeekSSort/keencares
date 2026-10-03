import { HomeReview } from "@lib/data/kc"
import Carousel from "@modules/common/components/carousel"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import { SectionHead } from "@modules/mobile/list"
import Stars from "@modules/products/components/pdp/stars"
import Image from "next/image"

/** Home page: what customers wrote, newest first, each linked to the product it is about. Hidden until there are reviews. */
export default function ReviewHighlights({ reviews }: { reviews: HomeReview[] }) {
  if (!reviews.length) return null
  const header = (
    <div className="hidden small:block">
      <h2 className="kc-shout text-[clamp(48px,9vh,88px)] text-blk-ink">What customers say</h2>
      <p className="mt-3 text-[18px] font-medium text-blk-ink/70">Real reviews from people who ordered</p>
    </div>
  )
  return (
    <section className="kc-screen bg-blk-paper py-7 small:py-[clamp(24px,5vh,96px)]">
      <div className="content-container w-full">
        <div className="small:hidden"><SectionHead title="What customers say" /></div>
        <Carousel label="Customer reviews" header={header}>
          {reviews.map((r) => (
            <li key={r.id} className="flex w-[82%] shrink-0 snap-start xsmall:w-[46%] small:w-[calc((100%-2*1.5rem)/3)]">
              <article className="flex w-full flex-col rounded-2xl border-2 border-blk-ink bg-white p-4 small:rounded-[28px] small:p-6">
                <div className="flex items-center justify-between gap-3">
                  <span role="img" aria-label={`${r.rating} out of 5 stars`}><Stars value={r.rating} size={18} /></span>
                  {r.verified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blk-lime px-2.5 py-0.5 text-[12px] font-bold text-blk-ink"><Icon name="check" size={13} /> Verified buyer</span>
                  )}
                </div>
                {r.title && <p className="mt-3 text-[17px] font-black leading-snug">{r.title}</p>}
                <p className="mt-2 line-clamp-5 text-[15px] leading-relaxed text-blk-ink/85 small:text-[16px]">{r.body}</p>
                <p className="mt-3 text-[14px] font-bold">{r.name}</p>
                <LocalizedClientLink href={`/products/${r.product.handle}`} className="group mt-auto flex items-center gap-3 border-t-2 border-blk-ink/10 pt-3">
                  <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl border-2 border-blk-ink bg-[#fff]">
                    {r.product.thumbnail && <Image src={r.product.thumbnail} alt="" fill sizes="48px" className="object-contain p-1" />}
                  </span>
                  <span className="line-clamp-2 text-[14px] font-semibold leading-snug group-hover:underline">{r.product.title}</span>
                </LocalizedClientLink>
              </article>
            </li>
          ))}
        </Carousel>
      </div>
    </section>
  )
}

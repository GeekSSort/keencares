import { HomeReview, HomeVideo } from "@lib/data/kc"
import Carousel from "@modules/common/components/carousel"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import { SectionHead } from "@modules/mobile/list"
import Stars from "@modules/products/components/pdp/stars"
import { parseVideo, ParsedVideo } from "@modules/products/components/pdp/video"
import VideoReels from "@modules/products/components/pdp/video-reels"
import Image from "next/image"

const sub = "kc-shout text-[26px] leading-none text-blk-ink small:text-[clamp(30px,5vh,44px)]"

/**
 * Home page "Reviews": product videos ("Watch before you buy") beside what customers wrote ("What customers say").
 * Either half shows on its own when the other has nothing; the section is hidden when both are empty.
 */
export default function ReviewHighlights({ reviews, videos }: { reviews: HomeReview[]; videos: HomeVideo[] }) {
  const reels = videos.flatMap(({ product, video }): ParsedVideo[] => {
    const v = parseVideo(video)
    // links with no thumbnail of their own (Facebook, .mp4) show the product photo
    return v ? [{ ...v, title: v.title || product.title, thumb: v.thumb || product.thumbnail }] : []
  })
  if (!reviews.length && !reels.length) return null
  const both = reviews.length > 0 && reels.length > 0

  return (
    <section className="kc-screen bg-blk-paper py-7 small:py-[clamp(24px,5vh,96px)]">
      <div className="content-container w-full">
        <div className="small:hidden"><SectionHead title="Reviews" /></div>
        <h2 className="kc-shout hidden text-[clamp(48px,9vh,88px)] text-blk-ink small:block">Reviews</h2>
        <div className={`grid grid-cols-[minmax(0,1fr)] gap-8 small:mt-[clamp(16px,4vh,40px)] small:gap-10 ${both ? "small:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" : ""}`}>
          {reels.length > 0 && (
            <div className="min-w-0">
              <div className="mb-7 flex items-end small:mb-9 small:h-12"><h3 className={sub}>Watch before you buy</h3></div>
              <VideoReels videos={reels} />
            </div>
          )}
          {reviews.length > 0 && (
            <div className="min-w-0">
              <Carousel label="Customer reviews" header={<h3 className={sub}>What customers say</h3>}>
                {reviews.map((r) => (
                  <li key={r.id} className={`flex w-[82%] shrink-0 snap-start xsmall:w-[46%] ${both ? "small:w-[calc((100%-1.5rem)/2)]" : "small:w-[calc((100%-2*1.5rem)/3)]"}`}>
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
          )}
        </div>
      </div>
    </section>
  )
}

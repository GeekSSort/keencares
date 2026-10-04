import { HomeReview, HomeVideo } from "@lib/data/kc"
import { getT } from "@lib/i18n/server"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import { SectionHead } from "@modules/mobile/list"
import Stars from "@modules/products/components/pdp/stars"
import { parseVideo, ParsedVideo } from "@modules/products/components/pdp/video"
import VideoReels from "@modules/products/components/pdp/video-reels"
import Image from "next/image"

/**
 * Home page "Reviews": one row that blends what customers wrote with product videos: a written review, a video,
 * a written review, and so on. Whichever runs out first, the rest of the other follows. Hidden when both are empty.
 */
export default async function ReviewHighlights({ reviews, videos }: { reviews: HomeReview[]; videos: HomeVideo[] }) {
  const reels = videos.flatMap(({ product, video }): ParsedVideo[] => {
    const v = parseVideo(video)
    // links with no thumbnail of their own (Facebook, .mp4) show the product photo
    return v ? [{ ...v, title: v.title || product.title, thumb: v.thumb || product.thumbnail }] : []
  })
  if (!reviews.length && !reels.length) return null
  const t = await getT()

  // as tall as the video card beside it (the row stretches). Phones: the same width as the video card too;
  // desktop: a little wider so the text has room
  const cards = reviews.map((r) => (
    <article key={r.id} className="flex w-[190px] flex-col overflow-hidden rounded-[18px] max-small:aspect-[9/16] border-2 border-blk-ink bg-white p-3.5 small:w-[340px] small:rounded-[28px] small:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span role="img" aria-label={t(`${r.rating} out of 5 stars`, `5-এর মধ্যে ${r.rating} স্টার`)}><Stars value={r.rating} size={18} /></span>
        {r.verified && (
          <span className="inline-flex items-center gap-1 rounded-full bg-blk-lime px-2.5 py-0.5 text-[12px] font-bold text-blk-ink"><Icon name="check" size={13} /> {t("Verified buyer", "যাচাই করা ক্রেতা")}</span>
        )}
      </div>
      {r.title && <p className="mt-3 line-clamp-2 text-[16px] font-black leading-snug small:text-[20px]">{r.title}</p>}
      <p className="mt-2 line-clamp-4 text-[14px] leading-relaxed text-blk-ink/85 small:line-clamp-6 small:text-[16px]">{r.body}</p>
      <p className="mt-3 text-[14px] font-bold">{r.name}</p>
      <LocalizedClientLink href={`/products/${r.product.handle}`} className="group mt-auto flex items-center gap-3 border-t-2 border-blk-ink/10 pt-3">
        <span className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl border-2 border-blk-ink bg-[#fff] small:h-12 small:w-12">
          {r.product.thumbnail && <Image src={r.product.thumbnail} alt="" fill sizes="48px" className="object-contain p-1" />}
        </span>
        <span className="line-clamp-2 text-[14px] font-semibold leading-snug group-hover:underline small:text-[14px]">{r.product.title}</span>
      </LocalizedClientLink>
    </article>
  ))

  return (
    <section className="kc-screen bg-blk-paper py-7 small:py-[clamp(24px,5vh,96px)]">
      <div className="content-container w-full">
        <div className="small:hidden"><SectionHead title={t("Reviews", "রিভিউ")} /></div>
        <h2 className="kc-shout hidden text-[clamp(48px,9vh,88px)] text-blk-ink small:block">{t("Reviews", "রিভিউ")}</h2>
        <p className="mb-[clamp(16px,4vh,36px)] mt-3 hidden text-[18px] font-medium text-blk-ink/70 small:block">{t("What customers say, and videos to watch before you buy", "ক্রেতারা কী বলছেন, আর কেনার আগে দেখার মতো ভিডিও")}</p>
        <VideoReels videos={reels} extras={cards} autoplay />
      </div>
    </section>
  )
}

import { HomeVideo } from "@lib/data/kc"
import { SectionHead } from "@modules/mobile/list"
import { parseVideo, ParsedVideo } from "@modules/products/components/pdp/video"
import VideoReels from "@modules/products/components/pdp/video-reels"

/** Home page: one video per product that has any, in the product page's reel carousel. Hidden until a product has a video. */
export default function VideoHighlights({ videos }: { videos: HomeVideo[] }) {
  const reels = videos.flatMap(({ product, video }): ParsedVideo[] => {
    const v = parseVideo(video)
    // links with no thumbnail of their own (Facebook, .mp4) show the product photo
    return v ? [{ ...v, title: v.title || product.title, thumb: v.thumb || product.thumbnail }] : []
  })
  if (!reels.length) return null
  return (
    <section className="kc-screen py-7 small:py-[clamp(24px,5vh,96px)]">
      <div className="content-container w-full">
        <div className="small:hidden"><SectionHead title="Watch before you buy" /></div>
        <h2 className="kc-shout hidden text-[clamp(48px,9vh,88px)] text-blk-ink small:block">Watch before you buy</h2>
        <p className="mb-[clamp(16px,4vh,36px)] mt-3 hidden text-[18px] font-medium text-blk-ink/70 small:block">Short videos of the products in use</p>
        <VideoReels videos={reels} />
      </div>
    </section>
  )
}

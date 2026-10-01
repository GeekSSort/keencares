import { BlogPost } from "@lib/data/blog"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Image from "next/image"

// Each tag gets a stable colour from the brand blocks
const TAG_COLOURS = ["#D4F53C", "#FF7EB0", "#8FD3FF", "#FFC93C", "#FF7A1A", "#C9B8FF"]
export const tagColour = (tag: string) =>
  TAG_COLOURS[[...tag].reduce((n, c) => n + c.charCodeAt(0), 0) % TAG_COLOURS.length]

export const formatDate = (iso: string, lang: "en" | "bn") =>
  new Date(iso).toLocaleDateString(lang === "bn" ? "bn-BD" : "en-GB", { day: "numeric", month: "long", year: "numeric" })

export const minutesLabel = (m: number, lang: "en" | "bn") =>
  lang === "bn" ? `${m.toLocaleString("bn-BD")} মিনিট পড়া` : `${m} min read`

export default function PostCard({ post, size = "md" }: { post: BlogPost; size?: "md" | "lg" }) {
  const big = size === "lg"
  return (
    <LocalizedClientLink
      href={`/blog/${post.slug}`}
      className={`group h-full ${big ? "grid grid-cols-1 small:grid-cols-12 small:items-center gap-6 small:gap-10" : "block"}`}
      lang={post.lang}
    >
      <div className={`relative aspect-[16/10] overflow-hidden rounded-[28px] border-2 border-blk-ink bg-blk-paper transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-[6px_6px_0_rgb(var(--kc-shadow))] ${big ? "small:col-span-7" : ""}`}>
        {post.cover_image ? (
          <Image
            src={post.cover_image}
            alt=""
            fill
            sizes={big ? "(max-width: 1024px) 100vw, 60vw" : "(max-width: 1024px) 100vw, 33vw"}
            className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-blk-green">
            <span className="kc-shout text-[64px] text-blk-lime">keencares</span>
          </div>
        )}
      </div>
      <div className={big ? "small:col-span-5" : "pt-4"}>
        {!!post.tags?.length && (
          <div className="mb-2 flex flex-wrap gap-1.5">
            {post.tags.slice(0, 3).map((t) => (
              <span key={t} className="rounded-full border-2 border-blk-ink px-2.5 py-0.5 text-[12px] font-bold" style={{ background: tagColour(t) }}>
                {t}
              </span>
            ))}
          </div>
        )}
        <h3 className={`${post.lang === "bn" ? "kc-shout kc-bn" : "kc-shout"} ${big ? "text-[40px] small:text-[56px]" : "text-[30px] small:text-[34px]"} text-blk-ink group-hover:underline decoration-4 underline-offset-4`}>
          {post.title}
        </h3>
        {post.excerpt && <p className={`mt-2 text-blk-ink/70 ${big ? "text-[17px]" : "text-[15px] line-clamp-2"}`}>{post.excerpt}</p>}
        <p className="mt-3 flex gap-4 text-[13px] font-semibold text-blk-ink/60">
          <span>{formatDate(post.published_at, post.lang)}</span>
          <span>{minutesLabel(post.reading_minutes, post.lang)}</span>
        </p>
      </div>
    </LocalizedClientLink>
  )
}

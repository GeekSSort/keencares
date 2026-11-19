import { BlogPost } from "@lib/data/blog"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CoverImage from "./cover-image"

// Each tag gets a stable colour from the brand blocks
const TAG_COLOURS = ["#BDEB3B", "#F3F6F1", "#FFFFFF"]
export const tagColour = (tag: string) =>
  TAG_COLOURS[[...tag].reduce((n, c) => n + c.charCodeAt(0), 0) % TAG_COLOURS.length]

export const formatDate = (iso: string, lang: "en" | "bn") =>
  new Date(iso).toLocaleDateString(lang === "bn" ? "bn-BD-u-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" })

export const minutesLabel = (m: number, lang: "en" | "bn") =>
  lang === "bn" ? `${m} মিনিট পড়া` : `${m} min read`

/** Phones: a post as a compact list row (photo, title, date). */
export function PostRow({ post }: { post: BlogPost }) {
  return (
    <LocalizedClientLink href={`/blog/${post.slug}`} className="flex items-center gap-3.5 px-4 py-3 transition-colors active:bg-blk-paper" lang={post.lang}>
      <span className="relative h-[76px] w-[76px] shrink-0 overflow-hidden rounded-xl">
        {post.cover_image ? (
          <CoverImage src={post.cover_image} sizes="76px" className="relative h-full w-full" />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center bg-blk-green text-[12px] font-bold text-white">keencares</span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        {!!post.tags?.length && <span className="block truncate text-[12px] font-semibold text-blk-leaf">{post.tags[0]}</span>}
        <span className={`${post.lang === "bn" ? "kc-bn " : ""}block text-[16px] font-semibold leading-snug line-clamp-2`}>{post.title}</span>
        <span className="mt-0.5 block text-[14px] text-blk-ink/70">{formatDate(post.published_at, post.lang)} · {minutesLabel(post.reading_minutes, post.lang)}</span>
      </span>
    </LocalizedClientLink>
  )
}

/** The home page's card (Figma frame "From the blog"): every tag, the whole title and summary, nothing cut short. */
function HomePostCard({ post }: { post: BlogPost }) {
  return (
    <LocalizedClientLink href={`/blog/${post.slug}`} className="group flex h-full flex-col" lang={post.lang}>
      <div className="relative aspect-[322/206] overflow-hidden rounded-2xl border-2 border-blk-ink bg-blk-paper transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-[6px_6px_0_rgb(var(--kc-shadow))] small:rounded-[28px]">
        {post.cover_image ? (
          <CoverImage src={post.cover_image} sizes="(max-width: 640px) 85vw, (max-width: 1024px) 70vw, 330px" className="absolute inset-0" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-blk-green">
            <span className="kc-shout text-[64px] text-blk-lime">keencares</span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col pt-4">
        <div className="flex min-h-[68px] flex-wrap content-start gap-2 pb-2">
          {(post.tags || []).slice(0, 2).map((t) => (
            <span key={t} className="kc-light h-fit rounded-full border-2 border-blk-ink px-2.5 py-0.5 text-[12px] font-bold leading-[18px]" style={{ background: tagColour(t) }}>
              {t}
            </span>
          ))}
        </div>
        <h3 className="text-[24px] font-extrabold leading-8 tracking-[-0.1px] text-blk-ink decoration-4 underline-offset-4 group-hover:underline" style={{ fontFamily: '"Anek Bangla Variable", "Hind Siliguri", sans-serif', minHeight: 128 }}>
          {post.title}
        </h3>
        {post.excerpt && <p className="pt-2 text-[16px] leading-6 text-blk-ink/70">{post.excerpt}</p>}
        <p className="mt-auto flex gap-4 pt-3 text-[14px] font-semibold leading-[21px] text-blk-ink/70">
          <span>{formatDate(post.published_at, post.lang)}</span>
          <span>{minutesLabel(post.reading_minutes, post.lang)}</span>
        </p>
      </div>
    </LocalizedClientLink>
  )
}

export default function PostCard({ post, size = "md" }: { post: BlogPost; size?: "md" | "lg" | "home" }) {
  if (size === "home") return <HomePostCard post={post} />
  const big = size === "lg"
  return (
    <LocalizedClientLink
      href={`/blog/${post.slug}`}
      className={`group h-full ${big ? "grid grid-cols-1 small:grid-cols-12 small:items-center gap-6 small:gap-10" : "flex flex-col"}`}
      lang={post.lang}
    >
      <div className={`relative aspect-[16/10] overflow-hidden rounded-2xl small:rounded-[28px] border-2 border-blk-ink bg-blk-paper transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-[6px_6px_0_rgb(var(--kc-shadow))] ${big ? "small:col-span-7" : ""}`}>
        {post.cover_image ? (
          <CoverImage
            src={post.cover_image}
            sizes={big ? "(max-width: 1024px) 100vw, 60vw" : "(max-width: 640px) 85vw, (max-width: 1024px) 70vw, 33vw"}
            eager={big}
            className="absolute inset-0"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-blk-green">
            <span className="kc-shout text-[64px] text-blk-lime">keencares</span>
          </div>
        )}
      </div>
      <div className={big ? "-mt-2 small:col-span-5 small:mt-0" : "flex flex-1 flex-col pt-4"}>
        {(!!post.tags?.length || !big) && (
          <div className={`mb-2 flex gap-1.5 ${big ? "flex-wrap" : "h-[26px] overflow-hidden"}`}>
            {(post.tags || []).slice(0, 2).map((t) => (
              <span key={t} className="kc-light min-w-0 max-w-[12rem] truncate rounded-full border-2 border-blk-ink px-2.5 py-0.5 text-[12px] font-bold" style={{ background: tagColour(t) }}>
                {t}
              </span>
            ))}
          </div>
        )}
        <h3 className={`${post.lang === "bn" ? "kc-shout kc-bn" : "kc-shout"} ${big ? "text-[32px] small:text-[44px]" : "line-clamp-3 min-h-[3lh] text-[24px] small:text-[28px]"} text-blk-ink group-hover:underline decoration-4 underline-offset-4`}>
          {post.title}
        </h3>
        {(post.excerpt || !big) && <p className={`mt-2 text-blk-ink/70 ${big ? "text-[16px]" : "line-clamp-2 min-h-[2lh] text-[16px]"}`}>{post.excerpt}</p>}
        <p className={`flex gap-4 text-[14px] font-semibold text-blk-ink/70 ${big ? "mt-3" : "mt-auto pt-3"}`}>
          <span>{formatDate(post.published_at, post.lang)}</span>
          <span>{minutesLabel(post.reading_minutes, post.lang)}</span>
        </p>
      </div>
    </LocalizedClientLink>
  )
}

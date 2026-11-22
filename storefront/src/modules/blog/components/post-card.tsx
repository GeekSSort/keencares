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

/**
 * The home page's card: a white card like the shop's other cards. Picture, one topic with the date and reading time, a two-line
 * title, a two-line summary and "Read article" at the foot, so every card in the row lines up whatever its text.
 */
function HomePostCard({ post, readLabel = "Read article" }: { post: BlogPost; readLabel?: string }) {
  const topic = post.tags?.[0]
  return (
    <LocalizedClientLink
      href={`/blog/${post.slug}`}
      className="group flex h-full flex-col overflow-hidden max-small:rounded-none max-small:border-0 max-small:bg-transparent max-small:hover:translate-y-0 max-small:hover:shadow-none rounded-[24px] border-[1.5px] border-[#1a2b21]/15 bg-white text-[#10261a] transition-all duration-300 hover:-translate-y-1 hover:border-[#1a2b21]/40 hover:shadow-[0_12px_28px_rgba(16,32,26,0.10)]"
      lang={post.lang}
    >
      <div className="relative aspect-[16/10] shrink-0 overflow-hidden bg-blk-paper max-small:rounded-2xl">
        {post.cover_image ? (
          <CoverImage src={post.cover_image} sizes="(max-width: 512px) 46vw, (max-width: 1280px) 45vw, 340px" className="absolute inset-0 transition-transform duration-500 group-hover:scale-[1.03]" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center bg-blk-green">
            <span className="kc-shout text-[48px] text-blk-lime">keencares</span>
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col pt-2.5 small:p-5">
        {/* phones (two cards side by side): topic, a three-line title, the date and "Read article" */}
        {topic && <p className="truncate text-[12px] leading-5 text-[#10261a]/60 small:hidden">{topic}</p>}
        <p className="flex min-w-0 items-center gap-2 max-small:hidden text-[12px] font-semibold leading-5 text-[#10261a]/60">
          {topic && <span className="kc-light min-w-0 truncate rounded-full bg-[#edf3df] px-2.5 py-0.5 text-[#0f3a22]">{topic}</span>}
          <span className="shrink-0">{formatDate(post.published_at, post.lang)}</span>
          <span aria-hidden className="shrink-0">·</span>
          <span className="shrink-0">{minutesLabel(post.reading_minutes, post.lang)}</span>
        </p>
        <h3 className="mt-0.5 line-clamp-3 text-[14px] font-semibold leading-5 small:mt-2.5 small:line-clamp-2 small:text-[17px] small:leading-[1.45]">{post.title}</h3>
        <p className="mt-1.5 text-[12px] leading-5 text-[#10261a]/60 small:hidden">{formatDate(post.published_at, post.lang)}</p>
        {post.excerpt && <p className="max-small:hidden mt-2 line-clamp-2 text-[14px] leading-6 text-[#10261a]/70 small:text-[16px]">{post.excerpt}</p>}
        <span className="mt-auto inline-flex items-center gap-1.5 pt-2 small:pt-4 text-[14px] font-bold text-[#0f3a22] group-hover:underline group-hover:underline-offset-4">
          {readLabel} <span aria-hidden className="transition-transform duration-300 group-hover:translate-x-1">→</span>
        </span>
      </div>
    </LocalizedClientLink>
  )
}

export default function PostCard({ post, size = "md", readLabel }: { post: BlogPost; size?: "md" | "lg" | "home"; readLabel?: string }) {
  if (size === "home") return <HomePostCard post={post} readLabel={readLabel} />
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

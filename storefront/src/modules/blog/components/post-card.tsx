import { BlogPost } from "@lib/data/blog"
import { getLang } from "@lib/i18n/server"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CoverImage from "./cover-image"

// Each tag gets a stable colour from the brand blocks
const TAG_COLOURS = ["#E0FA58", "#EAEAFC", "#FEF6DE", "#EAFAEE", "#E6EEFE", "#FCE6F0"]
export const tagColour = (tag: string) =>
  TAG_COLOURS[[...tag].reduce((n, c) => n + c.charCodeAt(0), 0) % TAG_COLOURS.length]

/** What a card may show as a tag: stray markdown and "SEO tags" headings left over from pasted text are dropped. A real topic is short. */
export function cleanTag(raw: string): string | null {
  const t = raw.replace(/[*#_`]+/g, "").replace(/\s+/g, " ").trim()
  if (!t || /\bseo\b|blog tags|product tags/i.test(t)) return null
  return t
}
/** the tags of a post that are fit to show, shortest first (a long keyword phrase is not a topic) */
export function cleanTags(tags: string[] | null | undefined): string[] {
  return [...new Set((tags ?? []).map(cleanTag).filter((t): t is string => !!t))].sort((a, b) => a.length - b.length)
}
/** the one tag a card shows, so every card has the same chip row: the shortest clean tag, and none when the only ones are keyword phrases */
export const cardTag = (tags: string[] | null | undefined) => cleanTags(tags).find((t) => t.length <= 26) ?? null

export const formatDate = (iso: string, lang: "en" | "bn") =>
  new Date(iso).toLocaleDateString(lang === "bn" ? "bn-BD-u-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" })

export const minutesLabel = (m: number, lang: "en" | "bn") =>
  lang === "bn" ? `${m} মিনিট পড়া` : `${m} min read`

/** Phones: a post as a compact list row (photo, title, date). */
/** The language a post's title is really written in: a title with Bangla letters is Bangla, whatever the post's
 *  language setting says (several Bangla posts are saved as English, and the English headline spacing cut their marks). */
export const titleLang = (post: BlogPost): string =>
  /[\u0980-\u09FF]/.test(post.title || "") ? "bn" : post.lang || "en"

export async function PostRow({ post }: { post: BlogPost }) {
  // dates and "min read" follow the language of the page, not of each article, so a list never mixes "14 June" with "14 জুন"
  const ui = (await getLang()) === "bn" ? "bn" : "en"
  const tag = cardTag(post.tags)
  return (
    <LocalizedClientLink href={`/blog/${post.slug}`} className="flex items-center gap-3.5 px-4 py-3 transition-colors active:bg-blk-paper" lang={titleLang(post)}>
      <span className="relative h-[76px] w-[76px] shrink-0 overflow-hidden rounded-xl">
        {post.cover_image ? (
          <CoverImage src={post.cover_image} sizes="76px" className="relative h-full w-full" />
        ) : (
          <span className="absolute inset-0 flex items-center justify-center bg-blk-green text-[12px] font-bold text-white">keencares</span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        {/* the tag line is always there (empty when a post has no short tag), so every row is the same height */}
        <span className="block h-[18px] truncate text-[12px] font-semibold leading-[18px] text-blk-leaf">{tag}</span>
        <span className={`${titleLang(post) === "bn" ? "kc-bn " : ""}line-clamp-2 text-[16px] font-semibold leading-snug`}>{post.title}</span>
        <span className="mt-0.5 block text-[14px] text-blk-ink/70">{formatDate(post.published_at, ui)} · {minutesLabel(post.reading_minutes, ui)}</span>
      </span>
    </LocalizedClientLink>
  )
}

export default async function PostCard({ post, size = "md" }: { post: BlogPost; size?: "md" | "lg" }) {
  const big = size === "lg"
  const bn = titleLang(post) === "bn"
  const ui = (await getLang()) === "bn" ? "bn" : "en"
  // one short topic chip on a card (the big one may carry up to three), so the chip row is the same on every card
  const shown = big ? cleanTags(post.tags).filter((t) => t.length <= 26).slice(0, 3) : [cardTag(post.tags)].filter((t): t is string => !!t)
  return (
    <LocalizedClientLink
      href={`/blog/${post.slug}`}
      className={`group h-full ${big ? "grid grid-cols-1 small:grid-cols-12 small:items-center gap-6 small:gap-10" : "kc-light flex w-full min-w-0 flex-col rounded-[28px] bg-white p-3 text-blk-ink small:p-4"}`}
      lang={titleLang(post)}
    >
      <div className={`relative aspect-[16/9] overflow-hidden rounded-[20px] small:urd-[22] bg-blk-paper ${big ? "small:col-span-7" : ""}`}>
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
      <div className={big ? "-mt-2 small:col-span-5 small:mt-0" : "flex flex-1 flex-col px-1 pb-1 pt-4"}>
        {(shown.length > 0 || !big) && (
          <div className={`mb-2 flex gap-1.5 ${big ? "flex-wrap" : "h-[26px] overflow-hidden"}`}>
            {shown.map((t) => (
              <span key={t} className="kc-light min-w-0 max-w-[12rem] truncate rounded-full px-2.5 py-0.5 text-[12px] font-bold" style={{ background: tagColour(t) }}>
                {t}
              </span>
            ))}
          </div>
        )}
        <h3 className={`${bn ? "kc-shout kc-bn" : "kc-shout"} ${big ? "text-[32px] max-small:line-clamp-3 small:text-[44px]" : "line-clamp-2 min-h-[2lh] text-[22px] small:text-[24px]"} ${bn ? "!leading-[1.3]" : ""} text-blk-ink group-hover:underline decoration-4 underline-offset-4`}>
          {post.title}
        </h3>
        {(post.excerpt || !big) && <p className={`mt-2 text-blk-ink/70 ${big ? "text-[16px]" : "line-clamp-2 min-h-[2lh] text-[16px]"}`}>{post.excerpt}</p>}
        <p className={`flex gap-4 text-[14px] font-semibold text-blk-ink/70 ${big ? "mt-3" : "mt-auto pt-3"}`}>
          <span>{formatDate(post.published_at, ui)}</span>
          <span>{minutesLabel(post.reading_minutes, ui)}</span>
        </p>
      </div>
    </LocalizedClientLink>
  )
}

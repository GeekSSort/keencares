import { listBlogPosts } from "@lib/data/blog"
import { getT } from "@lib/i18n/server"
import PostCard, { PostRow, tagColour } from "@modules/blog/components/post-card"
import { LargeTitle } from "@modules/mobile/list"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"
import { publicPath } from "@lib/util/country-path"

const CC = process.env.NEXT_PUBLIC_DEFAULT_REGION || "bd"

export async function generateMetadata(props: { searchParams: Promise<{ tag?: string; page?: string }> }): Promise<Metadata> {
  const { tag, page } = await props.searchParams
  const n = Math.max(1, Number(page) || 1)
  return {
    title: `${tag ? `Articles about ${tag}` : "Blog"}${n > 1 ? `, page ${n}` : ""}`,
    description: tag
      ? `KeenCares guides about ${tag}: what to buy, how to use it and how to check it is original.`
      : "Guides on supplements, skincare, baby care and everyday health from KeenCares.",
    // page 2, 3... are real pages so every post can be reached; a topic filter is a view of the same list
    alternates: { canonical: `${publicPath(CC, "/blog")}${!tag && n > 1 ? `?page=${n}` : ""}` },
    ...(tag ? { robots: { index: false, follow: true } } : {}),
  }
}

const PAGE = 9

export default async function BlogIndex(props: { searchParams: Promise<{ tag?: string; page?: string }> }) {
  const { tag, page } = await props.searchParams
  const tr = await getT()
  const pageNum = Math.max(1, Number(page) || 1)
  const [{ posts, count }, { posts: recent }] = await Promise.all([
    listBlogPosts({ tag, limit: PAGE, offset: (pageNum - 1) * PAGE }),
    listBlogPosts({ limit: 50 }),
  ])
  // the eight topics most posts share (a tag used once is no topic); the open one is always shown
  const counts = new Map<string, number>()
  for (const p of recent) for (const t of new Set(p.tags ?? [])) counts.set(t, (counts.get(t) ?? 0) + 1)
  const tags = [...counts].filter(([, n]) => n > 1).sort((a, z) => z[1] - a[1]).slice(0, 8).map(([t]) => t)
  if (tag && !tags.includes(tag)) tags.unshift(tag)
  const [featured, ...rest] = !tag && pageNum === 1 ? posts : [null, ...posts]
  const pages = Math.ceil(count / PAGE)

  const href = (t?: string, p?: number) => {
    const q = new URLSearchParams()
    if (t) q.set("tag", t)
    if (p && p > 1) q.set("page", String(p))
    const s = q.toString()
    return `/blog${s ? `?${s}` : ""}`
  }

  return (
    <>
      {/* phones: large title + a sideways topic scroller */}
      <div className="small:hidden">
        <LargeTitle title={tag ? `#${tag}` : tr("Blog", "ব্লগ")} sub={tr("Guides on supplements, skincare, baby care and everyday health.", "সাপ্লিমেন্ট, স্কিন কেয়ার, বেবি কেয়ার ও প্রতিদিনের স্বাস্থ্য নিয়ে লেখা।")} />
        {tags.length > 0 && (
          <nav aria-label={tr("Topics", "বিষয়")} className="no-scrollbar flex snap-x gap-2 overflow-x-auto scroll-px-4 px-4 pb-1 pt-1">
            <LocalizedClientLink href={href()} className={`inline-flex h-9 shrink-0 snap-start items-center rounded-full px-4 text-[14px] font-semibold ${!tag ? "bg-blk-ink text-white" : "bg-blk-paper"}`}>{tr("All", "সব")}</LocalizedClientLink>
            {tags.map((t) => (
              <LocalizedClientLink key={t} href={href(t)} aria-current={tag === t ? "page" : undefined} className={`inline-flex h-9 shrink-0 snap-start items-center rounded-full px-4 text-[14px] font-semibold ${tag === t ? "bg-blk-ink text-white" : "bg-blk-paper"}`}>
                {t}
              </LocalizedClientLink>
            ))}
          </nav>
        )}
      </div>
      <section className="hidden border-b-2 border-blk-ink bg-blk-green text-white small:block">
        <div className="content-container pb-10 pt-4 small:py-12">
          {/* not an <h1>: the phone title above is the page's one <h1>; this is the same title for wide screens */}
          <p role="heading" aria-level={1} className="kc-shout text-[80px] small:text-[120px]">{tr("Blog", "ব্লগ")}</p>
          <p className="mt-3 max-w-xl text-[16px] small:text-[20px] font-medium text-white">
            {tr("Guides on supplements, skincare, baby care and everyday health, written by the KeenCares team.", "সাপ্লিমেন্ট, স্কিন কেয়ার, বেবি কেয়ার ও প্রতিদিনের স্বাস্থ্য নিয়ে KeenCares টিমের লেখা।")}
          </p>
          {tags.length > 0 && (
            <nav aria-label={tr("Topics", "বিষয়")} className="mt-6 flex flex-wrap gap-2">
              <LocalizedClientLink
                href={href()}
                className={`inline-flex h-10 items-center rounded-full border-2 px-4 text-[14px] font-bold transition-transform hover:-translate-y-0.5 ${
                  !tag ? "border-white bg-white text-blk-ink" : "border-white/60 text-white"
                }`}
              >
                {tr("All topics", "সব বিষয়")}
              </LocalizedClientLink>
              {tags.map((t) => (
                <LocalizedClientLink
                  key={t}
                  href={href(t)}
                  aria-current={tag === t ? "page" : undefined}
                  className="kc-light inline-flex h-10 items-center rounded-full border-2 border-blk-ink px-4 text-[14px] font-bold text-blk-ink transition-transform hover:-translate-y-0.5"
                  style={{ background: tag === t ? "#FFFFFF" : tagColour(t) }}
                >
                  {t}
                </LocalizedClientLink>
              ))}
            </nav>
          )}
        </div>
      </section>

      <div className="content-container pb-10 pt-4 small:py-16">
        {posts.length === 0 ? (
          <div className="py-16 text-center">
            <p className="kc-shout text-[36px] small:text-[48px]">{tr("No posts yet", "এখনো কোনো লেখা নেই")}</p>
            <p className="mt-2 text-blk-ink/70">{tag ? tr("Nothing in this topic yet.", "এই বিষয়ে এখনো কিছু নেই।") : tr("New articles are on the way.", "নতুন লেখা শিগগিরই আসছে।")}</p>
            <LocalizedClientLink href="/store" className="mt-6 inline-flex h-12 items-center rounded-full bg-blk-ink px-6 font-bold text-white">
              {tr("Shop products", "পণ্য দেখুন")}
            </LocalizedClientLink>
          </div>
        ) : (
          <>
            <h2 className={tag ? "kc-shout mb-8 text-[44px] max-small:sr-only small:text-[64px]" : "sr-only"}>{tag ? `#${tag}` : tr("Latest posts", "নতুন লেখা")}</h2>
            {featured && (
              <div className="mb-7 small:mb-14">
                <PostCard post={featured} size="lg" />
              </div>
            )}
            {rest.some(Boolean) && (
              <ul className="-mx-4 overflow-hidden bg-white small:hidden [&>*+*]:border-t [&>*+*]:border-blk-ink/10">
                {rest.map((p) => (p ? <li key={p.id}><PostRow post={p} /></li> : null))}
              </ul>
            )}
            <ul className="hidden grid-cols-1 gap-x-6 gap-y-12 xsmall:grid-cols-2 small:grid medium:grid-cols-3">
              {rest.map((p) => (p ? <li key={p.id}><PostCard post={p} /></li> : null))}
            </ul>
            {pages > 1 && (
              <nav aria-label={tr("Pages", "পেজ")} className="mt-8 small:mt-14 flex items-center justify-center gap-2">
                {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                  <LocalizedClientLink
                    key={n}
                    href={href(tag, n)}
                    aria-current={n === pageNum ? "page" : undefined}
                    className={`flex h-11 w-11 items-center justify-center rounded-full border-2 border-blk-ink font-bold ${
                      n === pageNum ? "bg-blk-ink text-white" : "hover:bg-blk-lime"
                    }`}
                  >
                    {n}
                  </LocalizedClientLink>
                ))}
              </nav>
            )}
          </>
        )}
      </div>
    </>
  )
}

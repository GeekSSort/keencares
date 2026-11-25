import { listBlogPosts } from "@lib/data/blog"
import { getT } from "@lib/i18n/server"
import { SectionHead } from "@modules/mobile/list"
import PostCard, { PostRow } from "@modules/blog/components/post-card"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { pillClass } from "@modules/common/components/pill"
import SectionHeading from "@modules/common/components/section-heading"

/** Home page blog highlight: the four newest posts, one screen on desktop and a swipe row on phones. Hidden until a post is published. */
export default async function BlogTeaser() {
  const { posts } = await listBlogPosts({ limit: 4 })
  if (!posts.length) return null
  const t = await getT()
  // extra room under the last section of the home page, so the blog and the footer do not run into each other
  return (
    <section className="kc-screen pb-10 pt-4 small:pb-16 small:pt-6">
      <div className="content-wide">
        <div className="small:hidden"><SectionHead title={t("From the blog", "ব্লগ থেকে")} href="/blog" action={t("All", "সব")} /></div>
        <div className="mb-[clamp(16px,4vh,36px)] hidden small:flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <SectionHeading>{t("From the blog", "ব্লগ থেকে")}</SectionHeading>
          <LocalizedClientLink href="/blog" className={pillClass({ variant: "outline", size: "xl", className: "gap-2 bg-white transition-colors hover:bg-blk-ink hover:text-white" })}>
            {t("All articles", "সব লেখা")} <span aria-hidden>→</span>
          </LocalizedClientLink>
        </div>
        {/* phones: the newest as list rows (two on a phone, three on a small tablet) instead of tall swipe cards */}
        <ul className="overflow-hidden rounded-[22px] bg-white text-blk-ink small:hidden [&>*+*]:border-t [&>*+*]:border-blk-ink/10 max-xsmall:[&>li:nth-child(3)]:hidden">
          {posts.slice(0, 3).map((p) => (
            <li key={p.id}><PostRow post={p} /></li>
          ))}
        </ul>
        <ul className="hidden gap-3 small:grid small:auto-rows-fr small:grid-cols-4 small:gap-6">
          {posts.map((p) => (
            <li key={p.id} className="flex"><PostCard post={p} /></li>
          ))}
        </ul>
      </div>
    </section>
  )
}

import { listBlogPosts } from "@lib/data/blog"
import { getT } from "@lib/i18n/server"
import { SectionHead } from "@modules/mobile/list"
import PostCard from "@modules/blog/components/post-card"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { pillClass } from "@modules/common/components/pill"
import SectionHeading from "@modules/common/components/section-heading"

/** Home page blog highlight: the four newest posts, one screen on desktop and a swipe row on phones. Hidden until a post is published. */
export default async function BlogTeaser() {
  const { posts } = await listBlogPosts({ limit: 4 })
  if (!posts.length) return null
  const t = await getT()
  return (
    <section className="kc-screen py-7 small:py-[clamp(24px,5vh,96px)]">
      <div className="content-wide">
        <div className="small:hidden"><SectionHead title={t("From the blog", "ব্লগ থেকে")} href="/blog" action={t("All", "সব")} /></div>
        <div className="mb-[clamp(16px,4vh,36px)] hidden small:flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <SectionHeading>{t("From the blog", "ব্লগ থেকে")}</SectionHeading>
          <LocalizedClientLink href="/blog" className={pillClass({ variant: "outline", size: "xl", className: "gap-2 bg-white transition-colors hover:bg-blk-ink hover:text-white" })}>
            {t("All articles", "সব লেখা")} <span aria-hidden>→</span>
          </LocalizedClientLink>
        </div>
        <ul className="-mx-4 px-4 scroll-px-4 flex gap-3 overflow-x-auto no-scrollbar snap-x small:mx-0 small:px-0 small:grid small:auto-rows-fr small:grid-cols-4 small:gap-6 small:overflow-visible">
          {posts.map((p) => (
            <li key={p.id} className="flex w-[72%] shrink-0 snap-start small:w-auto"><PostCard post={p} /></li>
          ))}
        </ul>
      </div>
    </section>
  )
}

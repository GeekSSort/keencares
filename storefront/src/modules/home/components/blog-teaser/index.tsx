import { listBlogPosts } from "@lib/data/blog"
import { getT } from "@lib/i18n/server"
import { SectionHead } from "@modules/mobile/list"
import PostCard from "@modules/blog/components/post-card"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { H2, WRAP } from "../home-ui"

/** Home page blog highlight (Figma frame "From the blog"): the four newest posts, a swipe row on phones. Hidden until a post is published. */
export default async function BlogTeaser() {
  const { posts } = await listBlogPosts({ limit: 4 })
  if (!posts.length) return null
  const t = await getT()
  return (
    <section className="border-t border-[#10201a] bg-blk-paper py-7 small:py-10">
      <div className={WRAP}>
        <div className="small:hidden"><SectionHead title={t("From the blog", "ব্লগ থেকে")} href="/blog" action={t("All", "সব")} /></div>
        <div className="mt-0.5 hidden items-center justify-between gap-6 small:flex">
          <h2 className={H2}>{t("From the blog", "ব্লগ থেকে")}</h2>
          <LocalizedClientLink href="/blog" className="inline-flex h-11 shrink-0 items-center gap-2 rounded-full border-2 border-[#10201a] px-5 text-[16px] font-bold leading-6 text-[#10201a] transition-colors hover:bg-[#10201a] hover:text-white">
            {t("All articles", "সব লেখা")} <span aria-hidden>→</span>
          </LocalizedClientLink>
        </div>
        <ul className="-mx-4 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 no-scrollbar small:mx-0 small:mt-6 small:grid small:grid-cols-4 small:gap-x-6 small:overflow-visible small:px-0">
          {posts.map((p) => (
            <li key={p.id} className="w-[72%] shrink-0 snap-start small:w-auto"><PostCard post={p} size="home" /></li>
          ))}
        </ul>
      </div>
    </section>
  )
}

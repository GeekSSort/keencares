import { listBlogPosts } from "@lib/data/blog"
import { getT } from "@lib/i18n/server"
import { SectionHead } from "@modules/mobile/list"
import PostCard from "@modules/blog/components/post-card"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

/** Home page blog highlight: the four newest posts, one screen on desktop and a swipe row on phones. Hidden until a post is published. */
export default async function BlogTeaser() {
  const { posts } = await listBlogPosts({ limit: 4 })
  if (!posts.length) return null
  const t = await getT()
  return (
    <section className="kc-screen small:border-t-2 border-blk-ink bg-blk-paper py-7 small:py-[clamp(24px,5vh,96px)]">
      <div className="content-container w-full">
        <div className="small:hidden"><SectionHead title={t("From the blog", "ব্লগ থেকে")} href="/blog" action={t("All", "সব")} /></div>
        <div className="mb-[clamp(16px,4vh,36px)] hidden small:flex flex-wrap items-end gap-x-6 gap-y-3">
          <h2 className="kc-shout text-[clamp(48px,9vh,88px)]">{t("From the blog", "ব্লগ থেকে")}</h2>
          <LocalizedClientLink href="/blog" className="mb-1 inline-flex h-11 items-center gap-2 rounded-full border-2 border-blk-ink px-5 text-[16px] font-bold hover:bg-blk-ink hover:text-white">
            {t("All articles", "সব লেখা")} <span aria-hidden>→</span>
          </LocalizedClientLink>
        </div>
        <ul className="-mx-4 px-4 scroll-px-4 flex gap-3 overflow-x-auto no-scrollbar snap-x small:mx-0 small:px-0 small:grid small:grid-cols-4 small:gap-x-6 small:overflow-visible">
          {posts.map((p) => (
            <li key={p.id} className="w-[72%] shrink-0 snap-start small:w-auto"><PostCard post={p} /></li>
          ))}
        </ul>
      </div>
    </section>
  )
}

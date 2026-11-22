import { listBlogPosts } from "@lib/data/blog"
import { getT } from "@lib/i18n/server"
import PostCard from "@modules/blog/components/post-card"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { ArrowRight, H2, OUTLINE, WRAP } from "../home-ui"

/**
 * Home page blog highlight: the four newest posts as white cards, under the same heading and outline button as every other
 * section. Four in a row on wide screens, two by two on small laptops, a swipe row on phones. Hidden until a post is published.
 */
export default async function BlogTeaser() {
  const { posts } = await listBlogPosts({ limit: 4 })
  if (!posts.length) return null
  const t = await getT()
  return (
    <section className="kc-light border-t border-[#10201a] bg-blk-paper py-8 text-[#10261a] small:py-12">
      <div className={WRAP}>
        <div className="flex items-center justify-between gap-3">
          <h2 className={H2}>{t("From the blog", "ব্লগ থেকে")}</h2>
          <LocalizedClientLink href="/blog" className={`${OUTLINE} max-small:h-10 max-small:px-4 max-small:text-[14px]`}>
            {t("All articles", "সব লেখা")} <ArrowRight />
          </LocalizedClientLink>
        </div>
        <ul className="no-scrollbar -mx-4 mt-5 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 xsmall:-mx-6 xsmall:scroll-px-6 xsmall:px-6 small:mx-0 small:mt-6 small:grid small:grid-cols-2 small:gap-6 small:overflow-visible small:px-0 small:pb-0 medium:grid-cols-4">
          {posts.map((p) => (
            <li key={p.id} className="flex w-[80%] shrink-0 snap-start xsmall:w-[46%] small:w-auto">
              <PostCard post={p} size="home" readLabel={t("Read article", "পুরোটা পড়ুন")} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

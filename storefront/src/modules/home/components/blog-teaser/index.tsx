import { listBlogPosts } from "@lib/data/blog"
import { SectionHead } from "@modules/mobile/list"
import PostCard from "@modules/blog/components/post-card"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export default async function BlogTeaser() {
  const { posts } = await listBlogPosts({ limit: 3 })
  if (!posts.length) return null
  return (
    <section className="small:border-t-2 border-blk-ink bg-blk-paper py-7 small:py-24">
      <div className="content-container">
        <div className="small:hidden"><SectionHead title="From the blog" href="/blog" action="All" /></div>
        <div className="mb-9 hidden small:flex flex-wrap items-end gap-x-6 gap-y-3">
          <h2 className="kc-shout text-[52px] small:text-[88px]">From the blog</h2>
          <LocalizedClientLink href="/blog" className="mb-1 inline-flex h-11 items-center gap-2 rounded-full border-2 border-blk-ink px-5 text-[15px] font-bold hover:bg-blk-ink hover:text-white">
            All articles <span aria-hidden>→</span>
          </LocalizedClientLink>
        </div>
        <ul className="-mx-4 px-4 scroll-px-4 flex gap-3 overflow-x-auto no-scrollbar snap-x small:mx-0 small:px-0 small:grid small:grid-cols-2 medium:grid-cols-3 small:gap-x-6 small:gap-y-12 small:overflow-visible">
          {posts.map((p) => (
            <li key={p.id} className="w-[72%] shrink-0 snap-start small:w-auto"><PostCard post={p} /></li>
          ))}
        </ul>
      </div>
    </section>
  )
}

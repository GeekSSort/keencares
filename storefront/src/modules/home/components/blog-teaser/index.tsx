import { listBlogPosts } from "@lib/data/blog"
import PostCard from "@modules/blog/components/post-card"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

export default async function BlogTeaser() {
  const { posts } = await listBlogPosts({ limit: 3 })
  if (!posts.length) return null
  return (
    <section className="border-t-2 border-blk-ink bg-blk-paper py-16 small:py-24">
      <div className="content-container">
        <div className="mb-9 flex flex-wrap items-end gap-x-6 gap-y-3">
          <h2 className="kc-shout text-[52px] small:text-[88px]">From the blog</h2>
          <LocalizedClientLink href="/blog" className="mb-1 inline-flex h-11 items-center gap-2 rounded-full border-2 border-blk-ink px-5 text-[15px] font-bold hover:bg-blk-ink hover:text-white">
            All articles <span aria-hidden>→</span>
          </LocalizedClientLink>
        </div>
        <ul className="grid grid-cols-1 xsmall:grid-cols-2 medium:grid-cols-3 gap-x-6 gap-y-12">
          {posts.map((p) => (
            <li key={p.id}><PostCard post={p} /></li>
          ))}
        </ul>
      </div>
    </section>
  )
}

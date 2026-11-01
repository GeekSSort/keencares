import { getBlogPost, listBlogPosts } from "@lib/data/blog"
import { getT } from "@lib/i18n/server"
import { getBaseURL } from "@lib/util/env"
import { renderMarkdown } from "@lib/util/markdown"
import Breadcrumbs from "@modules/common/components/breadcrumbs"
import PostCard, { PostRow, formatDate, minutesLabel, tagColour } from "@modules/blog/components/post-card"
import Share from "@modules/blog/components/share"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"
import CoverImage from "@modules/blog/components/cover-image"
import { notFound } from "next/navigation"

type Props = { params: Promise<{ slug: string; countryCode: string }> }

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, countryCode } = await props.params
  const post = await getBlogPost(decodeURIComponent(slug))
  if (!post) return { title: "Post not found" }
  const title = post.seo_title || post.title
  const description = post.seo_description || post.excerpt || undefined
  return {
    title,
    description,
    alternates: { canonical: `${getBaseURL()}/${countryCode}/blog/${post.slug}` },
    openGraph: {
      type: "article",
      title,
      description,
      publishedTime: post.published_at,
      modifiedTime: post.updated_at,
      // a post without its own cover still needs a picture when it is shared
      images: [{ url: post.cover_image || "/opengraph-image.jpg" }],
      tags: post.tags ?? undefined,
    },
  }
}

export default async function BlogPostPage(props: Props) {
  const { slug, countryCode } = await props.params
  const post = await getBlogPost(decodeURIComponent(slug))
  if (!post) notFound()
  const tr = await getT()

  const { html, headings } = renderMarkdown(post.content ?? "")
  const bn = post.lang === "bn"
  const firstTag = post.tags?.[0]
  const related = (await listBlogPosts({ tag: firstTag, limit: 4 })).posts.filter((p) => p.id !== post.id).slice(0, 3)
  const fallback = related.length ? related : (await listBlogPosts({ limit: 4 })).posts.filter((p) => p.id !== post.id).slice(0, 3)

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt ?? undefined,
    image: post.cover_image || `${getBaseURL()}/opengraph-image.jpg`,
    datePublished: post.published_at,
    dateModified: post.updated_at || post.published_at,
    mainEntityOfPage: `${getBaseURL()}/${countryCode}/blog/${post.slug}`,
    // a named writer is a Person; the shop's own name is an Organization
    author: !post.author || /keencares/i.test(post.author) ? { "@type": "Organization", name: "KeenCares", url: getBaseURL() } : { "@type": "Person", name: post.author },
    publisher: { "@type": "Organization", name: "KeenCares", url: getBaseURL(), logo: { "@type": "ImageObject", url: `${getBaseURL()}/icon-512.png` } },
    inLanguage: bn ? "bn-BD" : "en",
  }

  return (
    <article lang={post.lang}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <header className="content-container pt-1 small:pt-14">
        <Breadcrumbs countryCode={countryCode} items={[{ label: tr("Blog", "ব্লগ"), href: "/blog" }, { label: post.title }]} className="mb-3 [&_ol]:justify-center small:[&_ol]:justify-start" />
        <LocalizedClientLink href="/blog" className="hidden items-center gap-2 text-[16px] font-bold hover:underline small:inline-flex">
          <span aria-hidden>←</span> {tr("Blog", "ব্লগ")}
        </LocalizedClientLink>
        {!!post.tags?.length && (
          <div className="mt-0 flex flex-wrap gap-2 small:mt-6">
            {post.tags.map((t) => (
              <LocalizedClientLink
                key={t}
                href={`/blog?tag=${encodeURIComponent(t)}`}
                className="kc-light rounded-full px-3 py-1 text-[14px] font-semibold text-blk-ink transition-transform hover:-translate-y-0.5 small:border-2 small:border-blk-ink small:font-bold"
                style={{ background: tagColour(t) }}
              >
                {t}
              </LocalizedClientLink>
            ))}
          </div>
        )}
        <h1 className={`${bn ? "kc-shout kc-bn" : "kc-shout"} mt-3 max-w-5xl text-[32px] small:mt-5 small:text-[56px] motion-safe:animate-kc-fade-up`}>
          {post.title}
        </h1>
        {post.excerpt && <p className="mt-3 max-w-3xl text-[16px] leading-[1.5] small:mt-5 small:text-[24px] small:font-medium small:leading-relaxed text-blk-ink/75">{post.excerpt}</p>}
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[14px] font-medium text-blk-ink/70 small:mt-6 small:gap-x-6 small:text-[14px] small:font-semibold small:text-blk-ink/70">
          {post.author && <span>{post.author}</span>}
          <time dateTime={post.published_at}>{formatDate(post.published_at, post.lang)}</time>
          <span>{minutesLabel(post.reading_minutes, post.lang)}</span>
        </p>
      </header>

      {post.cover_image && (
        <div className="content-container mt-5 small:mt-10">
          <div className="group relative aspect-[16/10] overflow-hidden rounded-2xl small:aspect-[16/8] small:rounded-[32px] small:border-2 small:border-blk-ink">
            <CoverImage src={post.cover_image} eager sizes="(max-width: 1440px) 100vw, 1440px" className="absolute inset-0" />
          </div>
        </div>
      )}

      <div className="content-container grid grid-cols-1 small:grid-cols-12 gap-10 py-6 small:py-16">
        {headings.length >= 2 && (
          <aside className="hidden small:col-span-3 order-first small:block">
            <nav aria-label={tr("In this article", "এই লেখায়")} className="small:sticky small:top-44 rounded-[24px] border-2 border-blk-ink bg-blk-paper p-5">
              <p className="mb-3 text-[14px] font-bold uppercase tracking-wide">{tr("In this article", "এই লেখায়")}</p>
              <ol className="flex flex-col gap-2 text-[16px]">
                {headings.map((h) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`} className="font-medium text-blk-ink/80 hover:text-blk-leaf hover:underline">{h.text}</a>
                  </li>
                ))}
              </ol>
            </nav>
          </aside>
        )}
        <div className={headings.length >= 2 ? "small:col-span-8 small:col-start-5" : "small:col-span-8 small:col-start-3"}>
          <div className={`kc-prose ${bn ? "kc-prose-bn" : ""}`} dangerouslySetInnerHTML={{ __html: html }} />
          <div className="mt-8 border-t-2 border-blk-ink pt-6 small:mt-12">
            <Share title={post.title} url={`${getBaseURL()}/${countryCode}/blog/${post.slug}`} />
          </div>
        </div>
      </div>

      {fallback.length > 0 && (
        <section className="bg-blk-paper py-7 dark:bg-transparent small:border-t-2 small:border-blk-ink small:py-20 small:dark:bg-blk-paper">
          <div className="content-container">
            <h2 className="mb-3 px-4 text-[16px] font-semibold text-blk-ink/70 small:hidden">{tr("Keep reading", "আরও পড়ুন")}</h2>
            <ul className="overflow-hidden rounded-2xl bg-white small:hidden [&>*+*]:border-t [&>*+*]:border-blk-ink/10">
              {fallback.map((p) => (
                <li key={p.id}><PostRow post={p} /></li>
              ))}
            </ul>
            <h2 className="kc-shout mb-8 hidden text-[48px] small:block small:text-[72px]">{tr("Keep reading", "আরও পড়ুন")}</h2>
            <ul className="hidden grid-cols-1 gap-x-6 gap-y-12 xsmall:grid-cols-2 small:grid medium:grid-cols-3">
              {fallback.map((p) => (
                <li key={p.id}><PostCard post={p} /></li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </article>
  )
}

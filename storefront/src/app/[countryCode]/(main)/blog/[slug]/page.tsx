import { getBlogPost, listBlogPosts } from "@lib/data/blog"
import { postDescription, postLanguage, stripBrand } from "@lib/util/blog-seo"
import { productsForPost } from "@lib/data/blog-products"
import { getT } from "@lib/i18n/server"
import { getBaseURL } from "@lib/util/env"
import { renderMarkdown } from "@lib/util/markdown"
import Breadcrumbs from "@modules/common/components/breadcrumbs"
import PostCard, { PostRow, formatDate, minutesLabel, tagColour, titleLang } from "@modules/blog/components/post-card"
import PostProducts from "@modules/blog/components/post-products"
import ReadingRail from "@modules/blog/components/reading-rail"
import Share from "@modules/blog/components/share"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Metadata } from "next"
import CoverImage from "@modules/blog/components/cover-image"
import { notFound } from "next/navigation"
import { publicPath } from "@lib/util/country-path"
import { OG_IMAGE, ogCommon } from "@lib/util/seo"
import { jsonLd as toLd } from "@lib/util/json-ld"

type Props = { params: Promise<{ slug: string; countryCode: string }> }

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, countryCode } = await props.params
  const post = await getBlogPost(decodeURIComponent(slug))
  if (!post) return { title: "Post not found" }
  const title = stripBrand(post.seo_title || post.title) // the title template adds the brand: some posts carried it as well ("... | KeenCares | KeenCares")
  const description = postDescription(post) // the editor's own, then the excerpt, then the start of the text
  const canonical = `${getBaseURL()}${publicPath(countryCode, `/blog/${post.slug}`)}`
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: {
      ...ogCommon(canonical),
      type: "article",
      title,
      description,
      publishedTime: post.published_at,
      modifiedTime: post.updated_at,
      // a post without its own cover still needs a picture when it is shared
      images: post.cover_image ? [{ url: post.cover_image, alt: title }] : [OG_IMAGE],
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
  const titleBn = titleLang(post) === "bn"
  const minutes = minutesLabel(post.reading_minutes, post.lang)
  const contents = tr("In this article", "এই লেখায়")
  const shareUrl = `${getBaseURL()}${publicPath(countryCode, `/blog/${post.slug}`)}`
  const firstTag = post.tags?.[0]
  const products = await productsForPost(post, countryCode, 3)
  const related = (await listBlogPosts({ tag: firstTag, limit: 4 })).posts.filter((p) => p.id !== post.id).slice(0, 3)
  const fallback = related.length ? related : (await listBlogPosts({ limit: 4 })).posts.filter((p) => p.id !== post.id).slice(0, 3)

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: stripBrand(post.title),
    description: postDescription(post),
    ...(post.tags?.length ? { keywords: post.tags.join(", ") } : {}),
    image: post.cover_image || `${getBaseURL()}/opengraph-image.jpg`,
    datePublished: post.published_at,
    dateModified: post.updated_at || post.published_at,
    mainEntityOfPage: `${getBaseURL()}${publicPath(countryCode, `/blog/${post.slug}`)}`,
    // a named writer is a Person; the shop's own name is an Organization
    author: !post.author || /keencares/i.test(post.author) ? { "@type": "Organization", name: "KeenCares", url: getBaseURL() } : { "@type": "Person", name: post.author },
    publisher: { "@type": "Organization", name: "KeenCares", url: getBaseURL(), logo: { "@type": "ImageObject", url: `${getBaseURL()}/icon-512.png` } },
    inLanguage: postLanguage(post), // a Bangla post saved as English still reads as Bangla
  }

  return (
    <article lang={post.lang}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: toLd(jsonLd) }} />

      <header className="content-container pt-1 text-center small:pt-12">
        <Breadcrumbs countryCode={countryCode} items={[{ label: tr("Blog", "ব্লগ"), href: "/blog" }, { label: post.title, href: `/blog/${post.slug}` }]} className="mb-4 max-small:hidden [&_ol]:justify-center" />
        {/* tags: phones get one scrolling row of 44px chips, computers a centred wrapping group */}
        {!!post.tags?.length && (
          <div className="no-scrollbar -mx-4 mt-2 flex gap-2 overflow-x-auto px-4 small:mx-0 small:flex-wrap small:justify-center small:overflow-visible small:px-0">
            {post.tags.slice(0, 3).map((t) => (
              <LocalizedClientLink
                key={t}
                href={`/blog?tag=${encodeURIComponent(t)}`}
                className="kc-light inline-flex shrink-0 items-center whitespace-nowrap rounded-full border-2 border-blk-ink px-3 py-0.5 text-[14px] font-bold text-blk-ink transition-transform max-small:h-11 hover:-translate-y-0.5"
                style={{ background: tagColour(t) }}
              >
                {t}
              </LocalizedClientLink>
            ))}
          </div>
        )}
        <h1 lang={titleLang(post)} className={`${titleBn ? "kc-shout kc-bn !leading-[1.25]" : "kc-shout"} mx-auto mt-4 max-w-4xl text-balance text-[32px] small:mt-6 small:text-[52px] motion-safe:animate-kc-fade-up`}>
          {post.title}
        </h1>
        {post.excerpt && <p className="mx-auto mt-4 max-w-2xl text-pretty text-[17px] leading-relaxed text-blk-ink/75 small:mt-6 small:text-[20px]">{post.excerpt}</p>}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[14px] font-semibold text-blk-ink/70 small:mt-7">
          {post.author && (
            <span className="inline-flex items-center gap-2 text-blk-ink">
              <span aria-hidden className="kc-light flex h-9 w-9 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime text-[14px] font-extrabold text-blk-ink">
                {[...post.author.trim()][0]?.toUpperCase()}
              </span>
              {post.author}
            </span>
          )}
          <time dateTime={post.published_at}>{formatDate(post.published_at, post.lang)}</time>
          <span>{minutes}</span>
        </div>
      </header>

      {post.cover_image && (
        <div className="content-container mt-6 small:mt-10">
          <div className="group relative mx-auto aspect-[16/9] max-w-[1100px] overflow-hidden rounded-2xl small:rounded-[32px] small:border-2 small:border-blk-ink">
            <CoverImage src={post.cover_image} eager sizes="(max-width: 1100px) 100vw, 1100px" className="absolute inset-0" />
          </div>
        </div>
      )}

      <div className="content-container mt-6 grid grid-cols-1 gap-x-12 small:mt-14 small:grid-cols-[240px_minmax(0,1fr)] medium:grid-cols-[240px_minmax(0,1fr)_64px]">
        <ReadingRail target="article-body" headings={headings} minutes={minutes} contentsLabel={contents}>
          {products.length > 0 ? (
            <PostProducts products={products} layout="rail" />
          ) : (
          <div className="kc-light rounded-[24px] border-2 border-blk-ink bg-blk-lime p-5 text-blk-ink shadow-[4px_4px_0_rgb(var(--kc-shadow))]">
              <p className="kc-shout text-[24px] leading-tight">{tr("Original products, delivered", "আসল পণ্য, বাড়ির দরজায়")}</p>
              <p className="mt-2 text-[14px] leading-snug">{tr("Supplements, skincare and baby care from trusted importers.", "বিশ্বস্ত আমদানিকারকের সাপ্লিমেন্ট, স্কিন কেয়ার ও বেবি কেয়ার।")}</p>
              <LocalizedClientLink href="/store" className="mt-4 inline-flex h-11 items-center rounded-full bg-blk-ink px-5 text-[14px] font-bold text-white">
                {tr("Shop now", "কিনুন")}
              </LocalizedClientLink>
            </div>
          
          )}
        </ReadingRail>

        <div className="mx-auto w-full min-w-0 max-w-[760px]">
          {headings.length >= 2 && (
            <details className="group mb-8 rounded-2xl border-2 border-blk-ink bg-blk-paper small:hidden">
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between px-4 text-[16px] font-bold [&::-webkit-details-marker]:hidden">
                {contents}
                <span aria-hidden className="text-[20px] transition-transform group-open:rotate-180">⌄</span>
              </summary>
              <ol className="px-4 pb-3">
                {headings.map((h) => (
                  <li key={h.id}>
                    <a href={`#${h.id}`} className="block py-2.5 text-[16px] font-medium text-blk-leaf">{h.text}</a>
                  </li>
                ))}
              </ol>
            </details>
          )}
          <div id="article-body" className={`kc-prose kc-read ${bn ? "kc-prose-bn" : ""}`} dangerouslySetInnerHTML={{ __html: html }} />
          <PostProducts products={products} layout="strip" />
          <div className="mt-10 border-t-2 border-blk-ink pt-6 medium:hidden">
            <Share title={post.title} url={shareUrl} />
          </div>
        </div>

        <aside aria-label={tr("Share", "শেয়ার")} className="hidden medium:block">
          <div className="sticky top-40">
            <Share title={post.title} url={shareUrl} layout="rail" />
          </div>
        </aside>
      </div>

      {fallback.length > 0 && (
        <section className="bg-blk-paper py-7 dark:bg-transparent small:border-t-2 small:border-blk-ink small:py-20 small:dark:bg-blk-paper">
          <div className="content-container">
            <h2 className="mb-3 px-4 text-[16px] font-semibold text-blk-ink/70 small:hidden">{tr("Keep reading", "আরও পড়ুন")}</h2>
            <ul className="overflow-hidden rounded-2xl bg-white small:hidden [&>*+*]:border-t [&>*+*]:border-blk-ink/10 max-xsmall:[&>li:nth-child(3)]:hidden">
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

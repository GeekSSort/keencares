import { sdk } from "@lib/config"

export type BlogPost = {
  id: string
  title: string
  slug: string
  excerpt: string | null
  content?: string
  cover_image: string | null
  tags: string[] | null
  author: string | null
  lang: "en" | "bn"
  published_at: string
  updated_at?: string
  seo_title: string | null
  seo_description: string | null
  reading_minutes: number
}

// Posts are edited in the admin, so cache briefly: new posts show within 5 minutes
const next = { revalidate: 300, tags: ["blog"] }

export const listBlogPosts = async (query: { tag?: string; limit?: number; offset?: number } = {}) =>
  sdk.client
    .fetch<{ posts: BlogPost[]; count: number }>("/store/blog-posts", {
      query: { limit: query.limit ?? 12, offset: query.offset ?? 0, ...(query.tag ? { tag: query.tag } : {}) },
      next,
      cache: "force-cache",
    })
    .catch(() => ({ posts: [] as BlogPost[], count: 0 }))

export const getBlogPost = async (slug: string) =>
  sdk.client
    .fetch<{ post: BlogPost }>(`/store/blog-posts/${encodeURIComponent(slug)}`, { next, cache: "force-cache" })
    .then(({ post }) => post)
    .catch(() => null)

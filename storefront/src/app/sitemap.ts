import { MetadataRoute } from "next"
import { sdk } from "@lib/config"
import { getBaseURL } from "@lib/util/env"
import { listCategories } from "@lib/data/categories"
import { listBlogPosts } from "@lib/data/blog"
import { listCollections } from "@lib/data/collections"
import { publicPath } from "@lib/util/country-path"

export const revalidate = 3600

const cc = process.env.NEXT_PUBLIC_DEFAULT_REGION || "bd"

async function allProducts() {
  const out: { handle: string; updated_at?: string }[] = []
  for (let offset = 0; ; offset += 100) {
    const { products, count } = await sdk.client
      .fetch<{ products: { handle: string; updated_at?: string }[]; count: number }>("/store/products", {
        query: { limit: 100, offset, fields: "handle,updated_at" },
      })
      .catch(() => ({ products: [], count: 0 }))
    out.push(...products)
    if (offset + 100 >= count) break
  }
  return out
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getBaseURL() + publicPath(cc, "").replace(/^\/$/, "")
  const [products, categories, blog, brands] = await Promise.all([
    allProducts(),
    listCategories({ fields: "handle,updated_at" }).catch(() => []),
    listBlogPosts({ limit: 200 }).catch(() => ({ posts: [] as any[] })),
    listCollections({ limit: "200", fields: "handle" }).then((r) => r.collections, () => []),
  ])
  const info = ["about", "contact", "faq", "delivery", "returns", "terms", "privacy", "blog", "bundles", "store", "categories"]
  return [
    { url: base, changeFrequency: "daily", priority: 1 },
    ...info.map((p) => ({ url: `${base}/${p}`, changeFrequency: "monthly" as const, priority: 0.5 })),
    ...categories.map((c) => ({ url: `${base}/categories/${c.handle}`, changeFrequency: "daily" as const, priority: 0.8 })),
    ...brands.map((c) => ({ url: `${base}/collections/${c.handle}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...products.map((p) => ({ url: `${base}/products/${p.handle}`, lastModified: p.updated_at, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...blog.posts.map((p) => ({ url: `${base}/blog/${p.slug}`, lastModified: p.updated_at || p.published_at, changeFrequency: "monthly" as const, priority: 0.5 })),
  ]
}

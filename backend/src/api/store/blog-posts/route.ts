import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BLOG_MODULE } from "../../../modules/blog"
import BlogModuleService from "../../../modules/blog/service"
import { readingMinutes } from "../../../modules/blog/utils"

const PUBLIC_FIELDS = [
  "id", "title", "slug", "excerpt", "cover_image", "tags", "author", "lang",
  "published_at", "updated_at", "seo_title", "seo_description", "content",
] as const

// GET /store/blog-posts?tag=&lang=&limit=&offset=  (published posts only)
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const blog: BlogModuleService = req.scope.resolve(BLOG_MODULE)
  const limit = Math.min(Number(req.query.limit) || 12, 50)
  const offset = Number(req.query.offset) || 0
  const { tag, lang } = req.query as Record<string, string | undefined>

  const filters: Record<string, unknown> = { status: "published", published_at: { $lte: new Date() } }
  if (lang === "en" || lang === "bn") filters.lang = lang

  let [posts, count] = await blog.listAndCountPosts(filters, {
    select: [...PUBLIC_FIELDS],
    order: { published_at: "DESC" },
    // tags live in a JSON column; filter in memory when a tag is requested
    ...(tag ? {} : { take: limit, skip: offset }),
  })

  if (tag) {
    const tagged = posts.filter((p) => Array.isArray(p.tags) && (p.tags as string[]).includes(tag))
    count = tagged.length
    posts = tagged.slice(offset, offset + limit)
  }

  res.json({
    posts: posts.map(({ content, ...p }) => ({ ...p, reading_minutes: readingMinutes(content) })),
    count,
    limit,
    offset,
  })
}

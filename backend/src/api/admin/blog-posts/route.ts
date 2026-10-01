import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BLOG_MODULE } from "../../../modules/blog"
import BlogModuleService from "../../../modules/blog/service"
import { uniqueSlug } from "./helpers"
import { PostBodyType } from "./validators"

// GET /admin/blog-posts?q=&status=&limit=&offset=
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const blog: BlogModuleService = req.scope.resolve(BLOG_MODULE)
  const { q, status } = req.query as Record<string, string | undefined>
  const limit = Math.min(Number(req.query.limit) || 20, 100)
  const offset = Number(req.query.offset) || 0

  const filters: Record<string, unknown> = {}
  if (status === "draft" || status === "published") filters.status = status
  if (q) filters.q = q

  const [posts, count] = await blog.listAndCountPosts(filters, {
    take: limit,
    skip: offset,
    order: { created_at: "DESC" },
  })
  res.json({ posts, count, limit, offset })
}

// POST /admin/blog-posts
export async function POST(req: MedusaRequest<PostBodyType>, res: MedusaResponse) {
  const blog: BlogModuleService = req.scope.resolve(BLOG_MODULE)
  const body = req.validatedBody
  const status = body.status ?? "draft"
  const post = await blog.createPosts({
    ...body,
    content: body.content ?? "",
    tags: body.tags ?? [],
    slug: await uniqueSlug(blog, body.slug || body.title),
    status,
    published_at: body.published_at
      ? new Date(body.published_at)
      : status === "published"
      ? new Date()
      : null,
  } as any)
  res.status(201).json({ post })
}

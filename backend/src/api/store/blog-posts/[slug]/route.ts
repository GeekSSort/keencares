import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"
import { BLOG_MODULE } from "../../../../modules/blog"
import BlogModuleService from "../../../../modules/blog/service"
import { readingMinutes } from "../../../../modules/blog/utils"

// GET /store/blog-posts/:slug  (published only)
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const blog: BlogModuleService = req.scope.resolve(BLOG_MODULE)
  const slug = decodeURIComponent(req.params.slug)
  const [post] = await blog.listPosts({
    slug,
    status: "published",
    published_at: { $lte: new Date() },
  })
  if (!post) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Post not found")
  res.json({ post: { ...post, reading_minutes: readingMinutes(post.content) } })
}

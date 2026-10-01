import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BLOG_MODULE } from "../../../../modules/blog"
import BlogModuleService from "../../../../modules/blog/service"
import { uniqueSlug } from "../helpers"
import { PostUpdateBodyType } from "../validators"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const blog: BlogModuleService = req.scope.resolve(BLOG_MODULE)
  const post = await blog.retrievePost(req.params.id)
  res.json({ post })
}

export async function POST(req: MedusaRequest<PostUpdateBodyType>, res: MedusaResponse) {
  const blog: BlogModuleService = req.scope.resolve(BLOG_MODULE)
  const current = await blog.retrievePost(req.params.id)
  const body = req.validatedBody
  const update: Record<string, unknown> = { ...body, id: current.id }

  if (body.slug !== undefined && body.slug !== current.slug) {
    update.slug = await uniqueSlug(blog, body.slug || body.title || current.title, current.id)
  }
  if (body.published_at !== undefined) {
    update.published_at = body.published_at ? new Date(body.published_at) : null
  }
  // First publish stamps the date
  if (body.status === "published" && !current.published_at && !body.published_at) {
    update.published_at = new Date()
  }

  const post = await blog.updatePosts(update as any)
  res.json({ post })
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const blog: BlogModuleService = req.scope.resolve(BLOG_MODULE)
  await blog.deletePosts(req.params.id)
  res.json({ id: req.params.id, object: "blog_post", deleted: true })
}

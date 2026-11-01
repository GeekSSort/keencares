import { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { BLOG_MODULE } from "../modules/blog"
import { alreadySeeded, markSeeded } from "../lib/seed-marks"
import posts from "./data/blog-posts"

/**
 * Puts the shop's articles (copied from keencares.com, then tidied into Markdown) into the blog. Run by every deploy, and it does
 * its work once per database: a post whose web address already exists is left exactly as it is, and once it has run it is not run
 * again (see lib/seed-marks.ts), so a post the owner later deletes does not come back. `FORCE=1` runs it again regardless.
 */
const STEP = "blog-2026-11"

export default async function seedBlog({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  if (process.env.FORCE !== "1" && (await alreadySeeded(container, STEP))) return logger.info("Blog posts: already seeded, nothing to do")

  const blog: any = container.resolve(BLOG_MODULE)
  const have = new Set(((await blog.listPosts({}, { select: ["slug"], take: 5000 })) as { slug: string }[]).map((p) => p.slug))
  const fresh = posts.filter((p) => !have.has(p.slug))
  if (fresh.length) await blog.createPosts(fresh.map((p) => ({ ...p, published_at: p.published_at ? new Date(p.published_at) : null })))
  await markSeeded(container, STEP)
  logger.info(`Blog posts: added ${fresh.length}, left ${posts.length - fresh.length} that were already there`)
}

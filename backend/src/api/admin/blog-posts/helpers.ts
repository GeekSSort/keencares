import BlogModuleService from "../../../modules/blog/service"
import { slugify } from "../../../modules/blog/utils"

// Make the slug unique by adding -2, -3 ... when needed
export async function uniqueSlug(blog: BlogModuleService, wanted: string, ignoreId?: string) {
  const base = slugify(wanted)
  let slug = base
  for (let n = 2; n < 200; n++) {
    const [hit] = await blog.listPosts({ slug }, { select: ["id"] })
    if (!hit || hit.id === ignoreId) return slug
    slug = `${base}-${n}`
  }
  return `${base}-${Date.now()}`
}

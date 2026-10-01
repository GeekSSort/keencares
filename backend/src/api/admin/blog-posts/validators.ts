import { z } from "@medusajs/framework/zod"

export const PostBody = z.object({
  title: z.string().min(1),
  slug: z.string().optional(),
  excerpt: z.string().nullish(),
  content: z.string().optional(),
  cover_image: z.string().nullish(),
  tags: z.array(z.string()).nullish(),
  author: z.string().nullish(),
  lang: z.enum(["en", "bn"]).optional(),
  status: z.enum(["draft", "published"]).optional(),
  published_at: z.string().nullish(),
  seo_title: z.string().nullish(),
  seo_description: z.string().nullish(),
})
export type PostBodyType = z.infer<typeof PostBody>

export const PostUpdateBody = PostBody.partial()
export type PostUpdateBodyType = z.infer<typeof PostUpdateBody>

import { model } from "@medusajs/framework/utils"

const Post = model.define("blog_post", {
  id: model.id({ prefix: "post" }).primaryKey(),
  title: model.text().searchable(),
  slug: model.text().unique(),
  excerpt: model.text().nullable(),
  // Markdown body
  content: model.text().default(""),
  cover_image: model.text().nullable(),
  tags: model.json().nullable(),
  author: model.text().nullable(),
  lang: model.enum(["en", "bn"]).default("en"),
  status: model.enum(["draft", "published"]).default("draft"),
  published_at: model.dateTime().nullable(),
  seo_title: model.text().nullable(),
  seo_description: model.text().nullable(),
})

export default Post

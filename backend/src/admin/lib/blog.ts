import { sdk } from "./sdk"

export type Post = {
  id: string
  title: string
  slug: string
  excerpt: string | null
  content: string
  cover_image: string | null
  tags: string[] | null
  author: string | null
  lang: "en" | "bn"
  status: "draft" | "published"
  published_at: string | null
  seo_title: string | null
  seo_description: string | null
  created_at: string
  updated_at: string
}

export const listPosts = (query: Record<string, string | number | undefined>) =>
  sdk.client.fetch<{ posts: Post[]; count: number }>("/admin/blog-posts", { query })

export const getPost = (id: string) => sdk.client.fetch<{ post: Post }>(`/admin/blog-posts/${id}`)

export const createPost = (body: Partial<Post>) =>
  sdk.client.fetch<{ post: Post }>("/admin/blog-posts", { method: "POST", body })

export const updatePost = (id: string, body: Partial<Post>) =>
  sdk.client.fetch<{ post: Post }>(`/admin/blog-posts/${id}`, { method: "POST", body })

export const deletePost = (id: string) =>
  sdk.client.fetch(`/admin/blog-posts/${id}`, { method: "DELETE" })

export const uploadImage = async (file: File) => {
  const { files } = await sdk.admin.upload.create({ files: [file] })
  return files[0].url
}

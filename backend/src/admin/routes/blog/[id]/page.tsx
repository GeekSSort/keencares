import { ArrowLeft, Trash } from "@medusajs/icons"
import {
  Badge, Button, Container, Heading, Input, Label, Select, Switch, Text, Textarea, toast, usePrompt,
} from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Link, useNavigate, useParams } from "react-router-dom"
import MarkdownEditor from "../../../components/blog/markdown-editor"
import PublishChecklist from "../../../components/blog/publish-checklist"
import { createPost, deletePost, getPost, Post, updatePost, uploadImage } from "../../../lib/blog"

type Form = {
  title: string
  slug: string
  excerpt: string
  content: string
  cover_image: string
  tags: string[]
  author: string
  lang: "en" | "bn"
  status: "draft" | "published"
  published_at: string
  seo_title: string
  seo_description: string
}

const EMPTY: Form = {
  title: "", slug: "", excerpt: "", content: "", cover_image: "", tags: [], author: "KeenCares",
  lang: "en", status: "draft", published_at: "", seo_title: "", seo_description: "",
}

// <input type="datetime-local"> works in local time; the API stores UTC
const toLocalInput = (iso: string) => {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

const toForm = (p: Post): Form => ({
  title: p.title, slug: p.slug, excerpt: p.excerpt ?? "", content: p.content ?? "", cover_image: p.cover_image ?? "",
  tags: p.tags ?? [], author: p.author ?? "", lang: p.lang, status: p.status,
  published_at: p.published_at ? toLocalInput(p.published_at) : "", seo_title: p.seo_title ?? "", seo_description: p.seo_description ?? "",
})

const toBody = (f: Form): Partial<Post> => ({
  title: f.title.trim(),
  slug: f.slug.trim() || undefined,
  excerpt: f.excerpt.trim() || null,
  content: f.content,
  cover_image: f.cover_image || null,
  tags: f.tags,
  author: f.author.trim() || null,
  lang: f.lang,
  status: f.status,
  published_at: f.published_at ? new Date(f.published_at).toISOString() : null,
  seo_title: f.seo_title.trim() || null,
  seo_description: f.seo_description.trim() || null,
})

const BlogEditorPage = () => {
  const { id } = useParams()
  const isNew = id === "new"
  const navigate = useNavigate()
  const qc = useQueryClient()
  const prompt = usePrompt()
  const [form, setForm] = useState<Form>(EMPTY)
  const [saved, setSaved] = useState<Form>(EMPTY)
  const [tagDraft, setTagDraft] = useState("")
  const [coverUploading, setCoverUploading] = useState(false)
  const coverInput = useRef<HTMLInputElement>(null)

  const { data, isLoading } = useQuery({
    queryKey: ["blog-post", id],
    queryFn: () => getPost(id!),
    enabled: !!id && !isNew,
  })

  useEffect(() => {
    if (data?.post) {
      const f = toForm(data.post)
      setForm(f)
      setSaved(f)
    }
  }, [data])

  const dirty = useMemo(() => JSON.stringify(form) !== JSON.stringify(saved), [form, saved])

  // Warn before closing the tab with unsaved work
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault()
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [dirty])

  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }))

  const save = useMutation({
    mutationFn: async (override?: Partial<Form>) => {
      const next = { ...form, ...override }
      if (!next.title.trim()) throw new Error("Add a title first")
      return isNew ? createPost(toBody(next)) : updatePost(id!, toBody(next))
    },
    onSuccess: ({ post }) => {
      const f = toForm(post)
      setForm(f)
      setSaved(f)
      qc.invalidateQueries({ queryKey: ["blog-posts"] })
      qc.setQueryData(["blog-post", post.id], { post })
      toast.success(post.status === "published" ? "Post published" : "Draft saved")
      if (isNew) navigate(`/blog/${post.id}`, { replace: true })
    },
    onError: (e: any) => toast.error("Could not save", { description: e?.message }),
  })

  const onSave = useCallback((override?: Partial<Form>) => save.mutate(override), [save])

  // Ctrl/Cmd + S saves
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault()
        onSave()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onSave])

  const onDelete = async () => {
    const ok = await prompt({
      title: "Delete this post?",
      description: `"${form.title}" will be removed from the blog. This can't be undone.`,
      confirmText: "Delete",
      cancelText: "Cancel",
    })
    if (!ok) return
    await deletePost(id!)
    qc.invalidateQueries({ queryKey: ["blog-posts"] })
    toast.success("Post deleted")
    navigate("/blog")
  }

  const onCover = async (file?: File) => {
    if (!file) return
    setCoverUploading(true)
    try {
      set("cover_image", await uploadImage(file))
    } catch (e: any) {
      toast.error("Upload failed", { description: e?.message })
    } finally {
      setCoverUploading(false)
    }
  }

  const addTag = () => {
    const t = tagDraft.trim().toLowerCase()
    if (t && !form.tags.includes(t)) set("tags", [...form.tags, t])
    setTagDraft("")
  }

  if (!isNew && isLoading) return <Container><Text>Loading…</Text></Container>

  const words = form.content.split(/\s+/).filter(Boolean).length
  const seoTitle = form.seo_title || form.title || "Post title"
  const seoDesc = form.seo_description || form.excerpt || "A short description of the post appears here in Google results."

  return (
    <div className="flex flex-col gap-y-3">
      {/* Top bar */}
      <Container className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div className="flex items-center gap-3">
          <Link to="/blog" className="text-ui-fg-subtle hover:text-ui-fg-base" aria-label="Back to posts"><ArrowLeft /></Link>
          <Heading level="h1">{isNew ? "New post" : "Edit post"}</Heading>
          <Badge size="2xsmall" color={form.status === "published" ? "green" : "grey"}>
            {form.status === "published" ? "Published" : "Draft"}
          </Badge>
          {dirty && <Text size="xsmall" className="text-ui-fg-muted">Unsaved changes</Text>}
        </div>
        <div className="flex items-center gap-2">
          {!isNew && form.status === "published" && (
            <Button size="small" variant="secondary" onClick={() => onSave({ status: "draft" })} isLoading={save.isPending}>
              Unpublish
            </Button>
          )}
          <Button size="small" variant="secondary" onClick={() => onSave()} isLoading={save.isPending}>
            {form.status === "published" ? "Save changes" : "Save draft"}
          </Button>
          {form.status !== "published" && (
            <Button size="small" onClick={() => onSave({ status: "published" })} isLoading={save.isPending}>
              Publish
            </Button>
          )}
        </div>
      </Container>

      <div className="grid grid-cols-1 gap-3 xl:grid-cols-[1fr_340px]">
        {/* Main column */}
        <Container className="flex flex-col gap-5 px-6 py-5">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="title">Title</Label>
            <Input id="title" value={form.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. How to choose a vitamin D3 supplement" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="slug">Web address</Label>
            <div className="flex items-center gap-2">
              <Text size="small" className="shrink-0 text-ui-fg-muted">/blog/</Text>
              <div className="flex-1"><Input id="slug" size="small" value={form.slug} onChange={(e) => set("slug", e.target.value)} placeholder="made from the title if left empty" /></div>
            </div>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="excerpt">Summary</Label>
            <Textarea id="excerpt" rows={2} value={form.excerpt} onChange={(e) => set("excerpt", e.target.value)} placeholder="One or two sentences shown on the blog page and in link previews" />
          </div>
          <div className="flex flex-col gap-1.5">
            <div className="flex items-end justify-between">
              <Label>Article</Label>
              <Text size="xsmall" className="text-ui-fg-muted">{words} words · about {Math.max(1, Math.round(words / 200))} min read</Text>
            </div>
            <MarkdownEditor value={form.content} onChange={(v) => set("content", v)} lang={form.lang} />
          </div>
        </Container>

        {/* Sidebar */}
        <div className="flex flex-col gap-3">
          <Container className="flex flex-col gap-4 px-6 py-5">
            <Heading level="h2">Publishing</Heading>
            <div className="flex items-center justify-between">
              <Label htmlFor="published">Published</Label>
              <Switch id="published" checked={form.status === "published"} onCheckedChange={(on) => set("status", on ? "published" : "draft")} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="date">Publish date</Label>
              <Input id="date" type="datetime-local" size="small" value={form.published_at} onChange={(e) => set("published_at", e.target.value)} />
              <Text size="xsmall" className="text-ui-fg-muted">Leave empty to use the moment you publish. A future date schedules the post.</Text>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Language</Label>
              <Select size="small" value={form.lang} onValueChange={(v) => set("lang", v as Form["lang"])}>
                <Select.Trigger><Select.Value /></Select.Trigger>
                <Select.Content>
                  <Select.Item value="en">English</Select.Item>
                  <Select.Item value="bn">বাংলা (Bangla)</Select.Item>
                </Select.Content>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="author">Author</Label>
              <Input id="author" size="small" value={form.author} onChange={(e) => set("author", e.target.value)} />
            </div>
          </Container>

          <PublishChecklist post={form} />

          <Container className="flex flex-col gap-3 px-6 py-5">
            <Heading level="h2">Cover image</Heading>
            {form.cover_image ? (
              <div className="relative overflow-hidden rounded-lg border border-ui-border-base">
                <img src={form.cover_image} alt="" className="aspect-[16/9] w-full object-cover" />
                <div className="absolute right-2 top-2 flex gap-1">
                  <Button size="small" variant="secondary" onClick={() => coverInput.current?.click()} isLoading={coverUploading}>Change</Button>
                  <Button size="small" variant="secondary" onClick={() => set("cover_image", "")}><Trash /></Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => coverInput.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => { e.preventDefault(); onCover(e.dataTransfer.files?.[0]) }}
                className="flex aspect-[16/9] w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-ui-border-strong text-ui-fg-subtle hover:bg-ui-bg-subtle"
              >
                <Text size="small" weight="plus">{coverUploading ? "Uploading…" : "Upload cover"}</Text>
                <Text size="xsmall" className="text-ui-fg-muted">Click or drop an image (1600×900 works best)</Text>
              </button>
            )}
            <input ref={coverInput} type="file" accept="image/*" className="hidden" onChange={(e) => onCover(e.target.files?.[0] ?? undefined)} />
          </Container>

          <Container className="flex flex-col gap-3 px-6 py-5">
            <Heading level="h2">Tags</Heading>
            <div className="flex flex-wrap gap-1.5">
              {form.tags.map((t) => (
                <button key={t} type="button" onClick={() => set("tags", form.tags.filter((x) => x !== t))} title="Remove tag">
                  <Badge size="2xsmall">{t} ×</Badge>
                </button>
              ))}
            </div>
            <Input
              size="small"
              value={tagDraft}
              onChange={(e) => setTagDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addTag() } }}
              onBlur={addTag}
              placeholder="Type a tag and press Enter (e.g. vitamins)"
            />
          </Container>

          <Container className="flex flex-col gap-3 px-6 py-5">
            <Heading level="h2">Search engines</Heading>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="seo-title">SEO title</Label>
              <Input id="seo-title" size="small" value={form.seo_title} onChange={(e) => set("seo_title", e.target.value)} placeholder={form.title} />
              <Text size="xsmall" className={seoTitle.length > 60 ? "text-ui-fg-error" : "text-ui-fg-muted"}>{seoTitle.length}/60</Text>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="seo-desc">SEO description</Label>
              <Textarea id="seo-desc" rows={3} value={form.seo_description} onChange={(e) => set("seo_description", e.target.value)} placeholder={form.excerpt} />
              <Text size="xsmall" className={seoDesc.length > 160 ? "text-ui-fg-error" : "text-ui-fg-muted"}>{seoDesc.length}/160</Text>
            </div>
            {/* Google result preview */}
            <div className="rounded-lg border border-ui-border-base p-3">
              <Text size="xsmall" className="text-ui-fg-muted">keencares.com › blog › {form.slug || "…"}</Text>
              <p className="truncate text-[15px] text-[#1a0dab]">{seoTitle}</p>
              <p className="line-clamp-2 text-[12px] text-ui-fg-subtle">{seoDesc}</p>
            </div>
          </Container>

          {!isNew && (
            <Container className="px-6 py-4">
              <Button size="small" variant="danger" onClick={onDelete}><Trash /> Delete post</Button>
            </Container>
          )}
        </div>
      </div>
    </div>
  )
}

export default BlogEditorPage

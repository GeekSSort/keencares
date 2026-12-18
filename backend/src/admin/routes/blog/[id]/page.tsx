import { Button, Container, Text, usePrompt } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { Suspense, useEffect, useMemo, useRef, useState } from "react"
import { useParams } from "react-router-dom"
import CoverPicker from "../../../components/blog/cover-picker"
import DetailsDrawer from "../../../components/blog/details-drawer"
import PostTopbar from "../../../components/blog/post-topbar"
import PublishDrawer from "../../../components/blog/publish-drawer"
import { useChecklistScore } from "../../../components/blog/publish-checklist"
import { usePostForm } from "../../../components/blog/use-post-form"
import { banglaShare } from "../../../lib/blog-check"
import { listPosts } from "../../../lib/blog"
import type ArticleEditorType from "../../../components/blog/article-editor"
import type PreviewModalType from "../../../components/blog/preview-modal"
import { lazyPart } from "../../../lib/lazy-page"

// The document editor (Tiptap and ProseMirror, about 600 KB) and the preview (a Markdown renderer) are separate downloads, fetched when a post
// is opened and when Preview is pressed, instead of with the whole admin on the first screen.
const ArticleEditor = lazyPart<Parameters<typeof ArticleEditorType>[0]>(() => import("../../../components/blog/article-editor.js"))
const PreviewModal = lazyPart<Parameters<typeof PreviewModalType>[0]>(() => import("../../../components/blog/preview-modal.js"))

/**
 * The post screen, built for writing: a big title, one or two sentences about the post, an optional cover picture and the
 * document editor. Everything else lives one click away (Details, Preview, Publish), and a draft saves itself.
 */
const BlogEditorPage = () => {
  const { id = "new" } = useParams()
  const prompt = usePrompt()
  const p = usePostForm(id)
  const { form, set } = p
  const score = useChecklistScore(form)
  const [details, setDetails] = useState(false)
  const [publish, setPublish] = useState(false)
  const [preview, setPreview] = useState(false)

  // the title box grows with what is typed
  const title = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = title.current
    if (!el) return
    el.style.height = "auto"
    el.style.height = `${el.scrollHeight}px`
  }, [form.title, p.isLoading])

  // topics already used on other posts, most used first
  const { data: all } = useQuery({ queryKey: ["blog-posts", "tags"], queryFn: () => listPosts({ limit: 100 }), staleTime: 60_000 })
  const popularTags = useMemo(() => {
    const n = new Map<string, number>()
    for (const post of all?.posts ?? []) for (const t of post.tags ?? []) n.set(t, (n.get(t) ?? 0) + 1)
    return [...n].sort((a, z) => z[1] - a[1]).map(([t]) => t)
  }, [all])

  // a Bangla text under the English setting (or the other way round) is the one slip that spoils how the post looks
  const share = banglaShare(`${form.title} ${form.content}`)
  const words = form.content.split(/\s+/).filter(Boolean).length
  const wrongLang = words >= 20 && ((share > 0.3 && form.lang === "en") || (share < 0.05 && form.lang === "bn"))

  const onDelete = async () => {
    const ok = await prompt({
      title: "Delete this post?",
      description: `"${form.title || "Untitled post"}" will be removed from the blog. This can't be undone.`,
      confirmText: "Delete",
      cancelText: "Keep it",
    })
    if (ok) await p.remove()
  }

  if (p.isLoading) return <Container><Text>Loading…</Text></Container>

  return (
    <div className="isolate mx-auto flex w-full max-w-[900px] flex-col gap-6 pb-24">
      <PostTopbar
        form={form}
        state={p.state}
        score={score}
        dirty={p.dirty}
        saving={p.saving}
        onPreview={() => setPreview(true)}
        onDetails={() => setDetails(true)}
        onPublish={() => setPublish(true)}
        onSave={() => void p.persist()}
      />

      <div className="flex flex-col gap-5 px-1">
        <textarea
          ref={title}
          rows={1}
          value={form.title}
          onChange={(e) => set("title", e.target.value.replace(/\n/g, " "))}
          onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault() }}
          placeholder="Post title"
          aria-label="Post title"
          lang={form.lang}
          className="w-full resize-none overflow-hidden bg-transparent text-[34px] font-bold leading-tight text-ui-fg-base outline-hidden placeholder:text-ui-fg-disabled"
        />
        <div>
          <textarea
            rows={2}
            value={form.excerpt}
            onChange={(e) => set("excerpt", e.target.value)}
            placeholder="A short description: one or two sentences that make people want to read it"
            aria-label="Short description"
            lang={form.lang}
            className="w-full resize-none rounded-lg border border-transparent bg-ui-bg-field px-3 py-2 text-[16px] leading-relaxed text-ui-fg-base outline-hidden placeholder:text-ui-fg-muted hover:bg-ui-bg-field-hover focus:border-ui-border-interactive focus:shadow-borders-focus"
          />
          <Text size="xsmall" className={`mt-1 text-right ${form.excerpt.length > 200 ? "text-ui-fg-error" : "text-ui-fg-muted"}`}>
            {form.excerpt.length > 0 ? `${form.excerpt.length} characters · 80 to 200 reads best on the blog list` : "Shown under the title and on the blog list"}
          </Text>
        </div>
        <CoverPicker value={form.cover_image} onChange={(v) => set("cover_image", v)} />

        {wrongLang && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-ui-tag-orange-bg px-4 py-2.5">
            <Text size="small" className="text-ui-tag-orange-text">
              {form.lang === "en" ? "This looks like Bangla, but the language is English." : "This looks like English, but the language is Bangla."}
            </Text>
            <Button size="small" variant="secondary" type="button" onClick={() => set("lang", form.lang === "en" ? "bn" : "en")}>
              Switch to {form.lang === "en" ? "Bangla" : "English"}
            </Button>
          </div>
        )}

        <div>
          <Suspense fallback={<div className="min-h-[50vh] rounded-lg border border-ui-border-base bg-ui-bg-subtle" aria-busy="true" />}>
            <ArticleEditor value={form.content} onChange={(v) => set("content", v)} lang={form.lang} />
          </Suspense>
          <Text size="xsmall" className="mt-1.5 text-ui-fg-muted">
            {words} words · about {Math.max(1, Math.round(words / 200))} min read. Paste from Google Docs or Word and the headings and lists come with it.
          </Text>
        </div>
      </div>

      <DetailsDrawer
        open={details}
        onOpenChange={setDetails}
        form={form}
        set={set}
        popularTags={popularTags}
        canDelete={p.hasId}
        onDelete={() => { setDetails(false); void onDelete() }}
      />
      <PublishDrawer
        open={publish}
        onOpenChange={setPublish}
        form={form}
        saving={p.saving}
        onPublish={async (at) => {
          if (await p.persist({ status: "published", published_at: at }, { done: at && new Date(at) > new Date() ? "Post scheduled" : "Post published" })) setPublish(false)
        }}
        onUnpublish={async () => {
          if (await p.persist({ status: "draft" }, { done: "Post taken off the blog" })) setPublish(false)
        }}
      />
      {preview && (
        <Suspense fallback={null}>
          <PreviewModal open={preview} onOpenChange={setPreview} form={form} />
        </Suspense>
      )}
    </div>
  )
}

export default BlogEditorPage

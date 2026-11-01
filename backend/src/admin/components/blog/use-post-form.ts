import { toast } from "@medusajs/ui"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useCallback, useEffect, useRef, useState } from "react"
import { useNavigate } from "react-router-dom"
import { createPost, deletePost, getPost, updatePost } from "../../lib/blog"
import { EMPTY, saveState, toBody, toForm, toLocalInput, type Form } from "../../lib/blog-form"

const AUTOSAVE_MS = 1500

/**
 * Everything the post screen needs to know about one post: the text being edited, whether it has been saved, and the actions.
 * A draft saves itself a moment after you stop typing (so nothing is lost and there is no Save button to forget); a post that is
 * already live is only saved when you press Save changes, because every change to it would go straight to readers.
 */
export function usePostForm(routeId: string) {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [postId, setPostId] = useState<string | null>(routeId === "new" ? null : routeId)
  const [form, setForm] = useState<Form>(EMPTY)
  const [saved, setSaved] = useState<Form>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState<number | null>(null)
  const [, tick] = useState(0)
  const loaded = useRef<string | null>(null)
  const formRef = useRef(form)
  formRef.current = form
  const idRef = useRef(postId)
  idRef.current = postId
  const busy = useRef(false)
  const again = useRef(false)

  // opening another post (or "new") from the same screen starts over
  useEffect(() => {
    if (routeId === idRef.current || (routeId === "new" && idRef.current === null)) return
    loaded.current = null
    setLastSaved(null)
    if (routeId === "new") {
      setPostId(null)
      setForm(EMPTY)
      setSaved(EMPTY)
    } else setPostId(routeId)
  }, [routeId])

  const { data, isLoading } = useQuery({ queryKey: ["blog-post", postId], queryFn: () => getPost(postId!), enabled: !!postId })
  useEffect(() => {
    if (!data?.post || loaded.current === data.post.id) return
    loaded.current = data.post.id
    const f = toForm(data.post)
    setForm(f)
    setSaved(f)
    setLastSaved(new Date(data.post.updated_at).getTime())
  }, [data])

  // "saved 2 min ago" keeps counting
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000)
    return () => clearInterval(t)
  }, [])

  const set = useCallback(<K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value })), [])
  const dirty = JSON.stringify(form) !== JSON.stringify(saved)
  const hasText = !!(form.title.trim() || form.content.trim())
  const autosaves = form.status === "draft" && saved.status === "draft"

  const persist = useCallback(async (override?: Partial<Form>, opts?: { quiet?: boolean; done?: string }) => {
    if (busy.current) {
      again.current = true
      return false
    }
    busy.current = true
    setSaving(true)
    const sent: Form = { ...formRef.current, ...override }
    try {
      const { post } = idRef.current ? await updatePost(idRef.current, toBody(sent)) : await createPost(toBody(sent))
      // what was typed stays as it is; the screen takes only what the server decides (its web address, the date it stamped)
      const server = { slug: sent.slug || post.slug, status: post.status, published_at: post.published_at ? toLocalInput(post.published_at) : sent.published_at }
      setSaved({ ...sent, ...server })
      setForm((f) => ({ ...f, slug: f.slug || server.slug, status: override?.status ? post.status : f.status, published_at: override?.status ? server.published_at : f.published_at }))
      setLastSaved(Date.now())
      qc.setQueryData(["blog-post", post.id], { post })
      qc.invalidateQueries({ queryKey: ["blog-posts"] })
      if (!idRef.current) {
        loaded.current = post.id
        idRef.current = post.id
        setPostId(post.id)
        navigate(`/blog/${post.id}`, { replace: true })
      }
      if (!opts?.quiet) toast.success(opts?.done ?? (post.status === "published" ? "Saved" : "Draft saved"))
      return true
    } catch (e: any) {
      toast.error("Could not save", { description: e?.message })
      return false
    } finally {
      busy.current = false
      setSaving(false)
      if (again.current) {
        again.current = false
        void persist(undefined, { quiet: true })
      }
    }
  }, [navigate, qc])

  // a draft saves itself a moment after the last change
  useEffect(() => {
    if (!dirty || !hasText || !autosaves) return
    const t = setTimeout(() => void persist(undefined, { quiet: true }), AUTOSAVE_MS)
    return () => clearTimeout(t)
  }, [form, dirty, hasText, autosaves, persist])

  // Ctrl/Cmd + S saves at once
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault()
        if (hasText) void persist()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [persist, hasText])

  // closing the tab with work that has not reached the server
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (dirty && hasText) e.preventDefault()
    }
    window.addEventListener("beforeunload", onBeforeUnload)
    return () => window.removeEventListener("beforeunload", onBeforeUnload)
  }, [dirty, hasText])

  const remove = async () => {
    if (!idRef.current) return navigate("/blog")
    await deletePost(idRef.current)
    qc.invalidateQueries({ queryKey: ["blog-posts"] })
    toast.success("Post deleted")
    navigate("/blog")
  }

  return {
    form, set, dirty, hasText, saving, persist, remove,
    hasId: !!postId,
    isLoading: !!postId && isLoading && loaded.current !== postId,
    state: saveState({ saving, hasId: !!postId, dirty, autosaves: autosaves && hasText, lastSaved }),
  }
}

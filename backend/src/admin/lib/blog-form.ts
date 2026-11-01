import type { Post } from "./blog"

/** The post as the screen edits it (strings and flat values), and the two ways to and from what the API stores. */
export type Form = {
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

export const EMPTY: Form = {
  title: "", slug: "", excerpt: "", content: "", cover_image: "", tags: [], author: "KeenCares",
  lang: "en", status: "draft", published_at: "", seo_title: "", seo_description: "",
}

// <input type="datetime-local"> works in local time; the API stores UTC
export const toLocalInput = (iso: string) => {
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
}

export const toForm = (p: Post): Form => ({
  title: p.title, slug: p.slug, excerpt: p.excerpt ?? "", content: p.content ?? "", cover_image: p.cover_image ?? "",
  tags: p.tags ?? [], author: p.author ?? "", lang: p.lang, status: p.status,
  published_at: p.published_at ? toLocalInput(p.published_at) : "", seo_title: p.seo_title ?? "", seo_description: p.seo_description ?? "",
})

/** `untitled` is what a post with no title yet is called when it is saved (an auto-saved draft may have text but no title). */
export const toBody = (f: Form, untitled = "Untitled post"): Partial<Post> => ({
  title: f.title.trim() || untitled,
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

/** "just now", "3 min ago", "2 h ago": how long ago something was saved. */
export function ago(ms: number, now = Date.now()): string {
  const s = Math.max(0, Math.round((now - ms) / 1000))
  if (s < 10) return "just now"
  if (s < 60) return `${s} s ago`
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  return `${Math.round(m / 60)} h ago`
}

/** What the person should see next to the title: where this post stands. */
export function saveState(o: { saving: boolean; hasId: boolean; dirty: boolean; autosaves: boolean; lastSaved: number | null; now?: number }): string {
  if (o.saving) return "Saving…"
  if (o.dirty) return o.autosaves ? "Saving soon…" : "Unsaved changes"
  if (!o.hasId) return "Not saved yet"
  return o.lastSaved !== null ? `Saved ${ago(o.lastSaved, o.now)}` : "Saved"
}

/** Is it live now, waiting for its date, or still a draft. */
export function postState(f: Pick<Form, "status" | "published_at">, now = Date.now()): "draft" | "scheduled" | "live" {
  if (f.status !== "published") return "draft"
  return f.published_at && new Date(f.published_at).getTime() > now ? "scheduled" : "live"
}

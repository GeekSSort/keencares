import { EMPTY, ago, postState, saveState, toBody, toForm } from "../blog-form"
import type { Post } from "../blog"

const post: Post = {
  id: "post_1", title: "T", slug: "t", excerpt: null, content: "x", cover_image: null, tags: null, author: null, lang: "bn",
  status: "draft", published_at: null, seo_title: null, seo_description: null, created_at: "", updated_at: "",
}

describe("blog form", () => {
  it("round-trips a post and names an untitled one", () => {
    expect(toForm(post).tags).toEqual([])
    expect(toBody(EMPTY).title).toBe("Untitled post")
    expect(toBody({ ...EMPTY, title: "  Hello  " }).title).toBe("Hello")
    expect(toBody({ ...EMPTY, published_at: "" }).published_at).toBeNull()
  })

  it("says how long ago, in words", () => {
    expect(ago(1000, 3000)).toBe("just now")
    expect(ago(0, 30_000)).toBe("30 s ago")
    expect(ago(0, 5 * 60_000)).toBe("5 min ago")
    expect(ago(0, 3 * 3600_000)).toBe("3 h ago")
  })

  it("tells where a post stands", () => {
    expect(saveState({ saving: true, hasId: true, dirty: true, autosaves: true, lastSaved: null })).toBe("Saving…")
    expect(saveState({ saving: false, hasId: true, dirty: true, autosaves: true, lastSaved: 0 })).toBe("Saving soon…")
    expect(saveState({ saving: false, hasId: true, dirty: true, autosaves: false, lastSaved: 0 })).toBe("Unsaved changes")
    expect(saveState({ saving: false, hasId: false, dirty: false, autosaves: true, lastSaved: null })).toBe("Not saved yet")
    expect(saveState({ saving: false, hasId: true, dirty: false, autosaves: true, lastSaved: 0, now: 120_000 })).toBe("Saved 2 min ago")
  })

  it("separates draft, scheduled and live", () => {
    const now = Date.parse("2026-11-01T10:00:00Z")
    expect(postState({ status: "draft", published_at: "" }, now)).toBe("draft")
    expect(postState({ status: "published", published_at: "2026-12-01T10:00" }, now)).toBe("scheduled")
    expect(postState({ status: "published", published_at: "2026-10-01T10:00" }, now)).toBe("live")
    expect(postState({ status: "published", published_at: "" }, now)).toBe("live")
  })
})

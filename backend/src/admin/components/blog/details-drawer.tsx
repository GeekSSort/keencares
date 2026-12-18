import { Trash } from "@medusajs/icons"
import { Badge, Button, Drawer, Input, Label, Select, Text, Textarea } from "@medusajs/ui"
import { useState } from "react"
import { banglaShare } from "../../lib/blog-check"
import type { Form } from "../../lib/blog-form"

const Section = ({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) => (
  <section className="flex flex-col gap-2 border-b border-ui-border-base py-5 first:pt-0 last:border-0">
    <div>
      <Text size="base" weight="plus">{title}</Text>
      {hint && <Text size="small" className="text-ui-fg-subtle">{hint}</Text>}
    </div>
    {children}
  </section>
)

/** Everything about a post that is not the writing itself, in plain words: topics, language, web address, how it looks on Google. */
export default function DetailsDrawer({
  open, onOpenChange, form, set, popularTags, canDelete, onDelete,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  form: Form
  set: <K extends keyof Form>(key: K, value: Form[K]) => void
  popularTags: string[]
  canDelete: boolean
  onDelete: () => void
}) {
  const [draft, setDraft] = useState("")
  const add = (raw: string) => {
    const t = raw.trim().toLowerCase().replace(/,$/, "")
    if (t && !form.tags.includes(t)) set("tags", [...form.tags, t])
    setDraft("")
  }
  const suggestions = popularTags.filter((t) => !form.tags.includes(t)).slice(0, 8)
  const seoTitle = form.seo_title || form.title || "Your post title"
  const seoDesc = form.seo_description || form.excerpt || "The short description appears here in Google results."
  const bn = banglaShare(`${form.title} ${form.content}`)

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <Drawer.Content>
        <Drawer.Header>
          <Drawer.Title>Post details</Drawer.Title>
          <Drawer.Description className="sr-only">Topics, language, web address and search results for this post</Drawer.Description>
        </Drawer.Header>
        <Drawer.Body className="overflow-y-auto">
          <Section title="Topics" hint="Words that group posts together. Readers can click one to see every post about it.">
            <div className="flex flex-wrap gap-1.5">
              {form.tags.map((t) => (
                <button key={t} type="button" onClick={() => set("tags", form.tags.filter((x) => x !== t))} title="Remove this topic" className="outline-hidden focus-visible:shadow-borders-focus">
                  <Badge size="2xsmall">{t} ×</Badge>
                </button>
              ))}
              {form.tags.length === 0 && <Text size="small" className="text-ui-fg-muted">No topics yet.</Text>}
            </div>
            <Input
              size="small"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); add(draft) } }}
              onBlur={() => add(draft)}
              placeholder="Type a topic and press Enter"
            />
            {suggestions.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <Text size="xsmall" className="text-ui-fg-muted">Used on other posts:</Text>
                {suggestions.map((t) => (
                  <button key={t} type="button" onClick={() => add(t)} className="rounded-full border border-ui-border-base px-2 py-0.5 text-xs text-ui-fg-subtle outline-hidden hover:bg-ui-bg-subtle focus-visible:shadow-borders-focus">
                    + {t}
                  </button>
                ))}
              </div>
            )}
          </Section>

          <Section title="Language" hint="Bangla posts get larger text and more line spacing.">
            <Select size="small" value={form.lang} onValueChange={(v) => set("lang", v as Form["lang"])}>
              <Select.Trigger><Select.Value /></Select.Trigger>
              <Select.Content>
                <Select.Item value="en">English</Select.Item>
                <Select.Item value="bn">বাংলা (Bangla)</Select.Item>
              </Select.Content>
            </Select>
            {form.lang === "en" && bn > 0.3 && (
              <Button size="small" variant="secondary" type="button" onClick={() => set("lang", "bn")}>The text looks like Bangla: switch to Bangla</Button>
            )}
            <div className="mt-2 flex flex-col gap-1.5">
              <Label htmlFor="author">Written by</Label>
              <Input id="author" size="small" value={form.author} onChange={(e) => set("author", e.target.value)} />
            </div>
          </Section>

          <Section title="Web address" hint="Made from the title when the post is first saved. Change it only if you must: links already shared stop working.">
            <div className="flex items-center gap-2">
              <Text size="small" className="shrink-0 text-ui-fg-muted">/blog/</Text>
              <div className="min-w-0 flex-1"><Input size="small" value={form.slug} onChange={(e) => set("slug", e.target.value)} placeholder="made from the title" /></div>
            </div>
          </Section>

          <Section title="How it looks on Google" hint="Leave these empty to use the title and the short description.">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="seo-title">Title on Google</Label>
              <Input id="seo-title" size="small" value={form.seo_title} onChange={(e) => set("seo_title", e.target.value)} placeholder={form.title} />
              <Text size="xsmall" className={seoTitle.length > 60 ? "text-ui-fg-error" : "text-ui-fg-muted"}>{seoTitle.length} of 60 characters</Text>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="seo-desc">Description on Google</Label>
              <Textarea id="seo-desc" rows={3} value={form.seo_description} onChange={(e) => set("seo_description", e.target.value)} placeholder={form.excerpt} />
              <Text size="xsmall" className={seoDesc.length > 160 ? "text-ui-fg-error" : "text-ui-fg-muted"}>{seoDesc.length} of 160 characters</Text>
            </div>
            <div className="rounded-lg border border-ui-border-base p-3">
              <Text size="xsmall" className="text-ui-fg-muted">keencares.com › blog › {form.slug || "…"}</Text>
              <p className="truncate text-[15px] text-[#1a0dab]">{seoTitle}</p>
              <p className="line-clamp-2 text-[12px] text-ui-fg-subtle">{seoDesc}</p>
            </div>
          </Section>

          {canDelete && (
            <Section title="Delete this post" hint="It is removed from the blog for good.">
              <div><Button size="small" variant="danger" type="button" onClick={onDelete}><Trash /> Delete post</Button></div>
            </Section>
          )}
        </Drawer.Body>
        <Drawer.Footer>
          <Drawer.Close asChild><Button size="small">Done</Button></Drawer.Close>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}

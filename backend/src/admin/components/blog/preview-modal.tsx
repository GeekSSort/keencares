import { FocusModal, Text } from "@medusajs/ui"
import { marked } from "marked"
import { useMemo } from "react"
import type { Form } from "../../lib/blog-form"
import { MD_CSS } from "./markdown-editor"

/** "See how it will look": the post the way a reader meets it (cover, title, summary, text). Full screen, closes with Esc. */
export default function PreviewModal({ open, onOpenChange, form }: { open: boolean; onOpenChange: (o: boolean) => void; form: Form }) {
  const html = useMemo(() => (open ? (marked.parse(form.content || "", { async: false }) as string) : ""), [open, form.content])
  return (
    <FocusModal open={open} onOpenChange={onOpenChange}>
      <FocusModal.Content>
        <FocusModal.Header>
          <FocusModal.Title className="sr-only">Preview</FocusModal.Title>
          <FocusModal.Description className="sr-only">How the post will look to readers</FocusModal.Description>
          <Text size="small" className="text-ui-fg-muted">Preview. This is how readers will see the post.</Text>
        </FocusModal.Header>
        <FocusModal.Body className="overflow-y-auto">
          <style>{MD_CSS}</style>
          <article className="mx-auto w-full max-w-[760px] px-5 py-10" lang={form.lang}>
            {form.tags.length > 0 && (
              <div className="mb-4 flex flex-wrap justify-center gap-2">
                {form.tags.slice(0, 3).map((t) => (
                  <span key={t} className="rounded-full border-2 border-[#10201a] bg-[#BDEB3B] px-3 py-0.5 text-[13px] font-bold text-[#10201a]">{t}</span>
                ))}
              </div>
            )}
            <h1 className="text-center text-[36px] font-extrabold leading-tight">{form.title || "Your title appears here"}</h1>
            {form.excerpt && <p className="mx-auto mt-4 max-w-xl text-center text-[18px] leading-relaxed text-ui-fg-subtle">{form.excerpt}</p>}
            <p className="mt-4 text-center text-[13px] font-semibold text-ui-fg-muted">{form.author}</p>
            {form.cover_image && <img src={form.cover_image} alt="" className="mt-8 max-h-[420px] w-full rounded-3xl border-2 border-[#10201a] bg-ui-bg-subtle object-contain" />}
            <div className="kc-md mt-10" lang={form.lang} dangerouslySetInnerHTML={{ __html: html }} />
          </article>
        </FocusModal.Body>
      </FocusModal.Content>
    </FocusModal>
  )
}

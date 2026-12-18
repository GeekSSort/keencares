import { Button, Text, toast } from "@medusajs/ui"
import { marked } from "marked"
import { useMemo, useRef, useState } from "react"
import { cleanMarkdown } from "../../lib/blog-clean"
import { uploadImage } from "../../lib/blog"

type Mode = "write" | "preview" | "split"

// Preview styles: close to the article page readers see (admin has no typography plugin)
export const MD_CSS = `
.kc-md{max-width:720px;margin:0 auto;font-size:16px;line-height:1.85;color:var(--fg-base)}
.kc-md[lang=bn]{line-height:2;font-size:17px}
.kc-md>*+*{margin-top:1.1em}
.kc-md>p:first-child{font-size:1.08em}
.kc-md h1{font-size:28px;font-weight:700;margin:1.6em 0 .5em}
.kc-md h2{font-size:25px;line-height:1.3;font-weight:700;margin:2em 0 .5em}
.kc-md h3{font-size:20px;line-height:1.35;font-weight:700;margin:1.6em 0 .4em}
.kc-md h2+*,.kc-md h3+*{margin-top:.6em}
.kc-md strong{font-weight:700}
.kc-md ul{list-style:none;padding:0}
.kc-md ul>li{position:relative;padding-left:1.5em}
.kc-md ul>li::before{content:"";position:absolute;left:.15em;top:.7em;width:.55em;height:.55em;border-radius:99px;background:#00873F}
.kc-md ol{list-style:decimal;padding-left:1.5em}
.kc-md li+li{margin-top:.5em}
.kc-md blockquote{border:2px solid #10201a;background:#BDEB3B;color:#10201a;border-radius:16px;padding:.8em 1.1em;font-weight:600}
.kc-md a{color:#00733a;text-decoration:underline;text-underline-offset:3px}
.kc-md img{max-width:100%;border-radius:16px}
.kc-md code{background:var(--bg-subtle);padding:.1em .35em;border-radius:4px;font-size:.9em}
.kc-md hr{border-color:var(--border-base)}
.kc-md table{display:block;overflow-x:auto;border-collapse:collapse;font-size:15px}.kc-md td,.kc-md th{border:1px solid var(--border-strong);padding:.5em .8em;text-align:left}.kc-md th{background:#e3f4e8;color:#10201a}
`

export default function MarkdownEditor({ value, onChange, lang = "en", embedded = false }: { value: string; onChange: (v: string) => void; lang?: "en" | "bn"; embedded?: boolean }) {
  const [mode, setMode] = useState<Mode>("split")
  const [uploading, setUploading] = useState(false)
  const area = useRef<HTMLTextAreaElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const html = useMemo(() => marked.parse(value || "", { async: false }) as string, [value])

  // Wrap the selection (or insert at the cursor) and keep focus
  const apply = (before: string, after = "", placeholder = "") => {
    const el = area.current
    if (!el) return
    const { selectionStart: s, selectionEnd: e } = el
    const selected = value.slice(s, e) || placeholder
    const next = value.slice(0, s) + before + selected + after + value.slice(e)
    onChange(next)
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(s + before.length, s + before.length + selected.length)
    })
  }
  // Prefix every selected line (lists, headings, quotes)
  const prefixLines = (prefix: string | ((i: number) => string)) => {
    const el = area.current
    if (!el) return
    const { selectionStart: s, selectionEnd: e } = el
    const lineStart = value.lastIndexOf("\n", s - 1) + 1
    const block = value.slice(lineStart, e) || ""
    const lines = block.split("\n").map((l, i) => (typeof prefix === "function" ? prefix(i) : prefix) + l)
    onChange(value.slice(0, lineStart) + lines.join("\n") + value.slice(e))
    requestAnimationFrame(() => el.focus())
  }

  const onImage = async (file?: File) => {
    if (!file) return
    setUploading(true)
    try {
      const url = await uploadImage(file)
      apply(`\n![${file.name.replace(/\.[^.]+$/, "")}](${url})\n`)
      toast.success("Image added")
    } catch (e: any) {
      toast.error("Upload failed", { description: e?.message })
    } finally {
      setUploading(false)
    }
  }

  // Fix headings and lists pasted from Word, Google Docs or another site; the toast can put the old text back
  const tidy = (before: string, after: string, apply: (v: string) => void, said: string) => {
    if (after.trim() === before.trim()) return false
    apply(after)
    toast.success(said, { action: { label: "Undo", altText: "Put the text back as it was", onClick: () => onChange(value) } })
    return true
  }
  const tidyAll = () => {
    if (!tidy(value, cleanMarkdown(value), onChange, "Text tidied")) toast.info("Nothing to tidy", { description: "Headings and lists already look right." })
  }
  const onPasteText = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const text = e.clipboardData.getData("text/plain")
    if (text.length < 300) return // a few words: paste as they are
    const cleaned = cleanMarkdown(text)
    if (cleaned.trim() === text.trim()) return
    e.preventDefault()
    const el = area.current
    const s = el?.selectionStart ?? value.length
    const end = el?.selectionEnd ?? value.length
    onChange(value.slice(0, s) + cleaned.trimEnd() + "\n" + value.slice(end))
    toast.success("Pasted text tidied", { description: "Headings and lists were fixed as you pasted.", action: { label: "Undo", altText: "Put the text back as it was", onClick: () => onChange(value) } })
  }

  const tools: { label: string; title: string; run: () => void }[] = [
    { label: "H2", title: "Heading", run: () => prefixLines("## ") },
    { label: "H3", title: "Sub-heading", run: () => prefixLines("### ") },
    { label: "B", title: "Bold (Ctrl+B)", run: () => apply("**", "**", "bold text") },
    { label: "I", title: "Italic (Ctrl+I)", run: () => apply("_", "_", "italic text") },
    { label: "Link", title: "Link", run: () => apply("[", "](https://)", "link text") },
    { label: "• List", title: "Bulleted list", run: () => prefixLines("- ") },
    { label: "1. List", title: "Numbered list", run: () => prefixLines((i) => `${i + 1}. `) },
    { label: "Quote", title: "Quote", run: () => prefixLines("> ") },
    { label: "—", title: "Divider", run: () => apply("\n\n---\n\n") },
  ]

  return (
    <div className={embedded ? "" : "overflow-hidden rounded-lg border border-ui-border-base"}>
      <style>{MD_CSS}</style>
      <div className="flex flex-wrap items-center gap-1 border-b border-ui-border-base bg-ui-bg-subtle px-2 py-1.5">
        {tools.map((t) => (
          <button
            key={t.label}
            type="button"
            title={t.title}
            onClick={t.run}
            className="flex h-8 min-w-8 items-center justify-center rounded px-2 text-[13px] font-semibold text-ui-fg-subtle outline-hidden hover:bg-ui-bg-base hover:text-ui-fg-base focus-visible:shadow-borders-focus"
          >
            {t.label}
          </button>
        ))}
        <Button size="small" variant="transparent" type="button" isLoading={uploading} onClick={() => fileInput.current?.click()}>
          Image
        </Button>
        <button
          type="button"
          title="Fix headings and lists pasted from Word or Google Docs"
          onClick={tidyAll}
          className="flex h-8 items-center rounded px-2 text-[13px] font-semibold text-ui-fg-subtle outline-hidden hover:bg-ui-bg-base hover:text-ui-fg-base focus-visible:shadow-borders-focus"
        >
          Tidy
        </button>
        <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(e) => onImage(e.target.files?.[0] ?? undefined)} />
        <div className="ml-auto flex rounded-md bg-ui-bg-base p-0.5">
          {(["write", "split", "preview"] as Mode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded px-2.5 py-1 text-xs font-medium capitalize ${mode === m ? "bg-ui-bg-component text-ui-fg-base shadow-xs" : "text-ui-fg-muted"}`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className={`grid ${mode === "split" ? "grid-cols-2 divide-x divide-ui-border-base" : "grid-cols-1"}`}>
        {mode !== "preview" && (
          <textarea
            ref={area}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") { e.preventDefault(); apply("**", "**", "bold text") }
              if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "i") { e.preventDefault(); apply("_", "_", "italic text") }
            }}
            onPaste={(e) => {
              const file = Array.from(e.clipboardData.files).find((f) => f.type.startsWith("image/"))
              if (file) { e.preventDefault(); onImage(file); return }
              onPasteText(e)
            }}
            onDrop={(e) => {
              const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith("image/"))
              if (file) { e.preventDefault(); onImage(file) }
            }}
            placeholder={"Write your post here, like an e-mail.\n\nTo make a heading, bold text, a list or a link, select the words and press a button above.\n\nPaste text from Word or Google Docs and the headings and lists are fixed for you. Paste or drop pictures straight in."}
            className="min-h-[520px] w-full resize-y bg-ui-bg-base p-4 font-mono text-[13px] leading-relaxed text-ui-fg-base outline-hidden"
          />
        )}
        {mode !== "write" && (
          <div className="max-h-[720px] min-h-[520px] overflow-y-auto bg-ui-bg-base p-5">
            {value.trim() ? (
              <div className="kc-md" lang={lang} dangerouslySetInnerHTML={{ __html: html }} />
            ) : (
              <Text size="small" className="text-ui-fg-muted">The preview appears here as you write.</Text>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

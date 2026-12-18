import { Button, Text, toast } from "@medusajs/ui"
import Image from "@tiptap/extension-image"
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table"
import { Markdown } from "@tiptap/markdown"
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react"
import StarterKit from "@tiptap/starter-kit"
import { useEffect, useRef, useState } from "react"
import { cleanMarkdown } from "../../lib/blog-clean"
import { tidyPastedHtml } from "../../lib/blog-paste"
import { uploadImage } from "../../lib/blog"
import MarkdownEditor from "./markdown-editor"

// The writing surface looks like the article page readers see.
const DOC_CSS = `
.kc-doc .ProseMirror{min-height:520px;max-width:720px;margin:0 auto;padding:20px 8px;outline:none;font-size:16px;line-height:1.85;color:var(--fg-base)}
.kc-doc[lang=bn] .ProseMirror{line-height:2;font-size:17px}
.kc-doc .ProseMirror>*+*{margin-top:1.1em}
.kc-doc .ProseMirror h2{font-size:25px;line-height:1.3;font-weight:700;margin:2em 0 .5em}
.kc-doc .ProseMirror h3{font-size:20px;line-height:1.35;font-weight:700;margin:1.6em 0 .4em}
.kc-doc .ProseMirror h2+*,.kc-doc .ProseMirror h3+*{margin-top:.6em}
.kc-doc .ProseMirror strong{font-weight:700}
.kc-doc .ProseMirror ul{list-style:none;padding:0}
.kc-doc .ProseMirror ul>li{position:relative;padding-left:1.5em}
.kc-doc .ProseMirror ul>li::before{content:"";position:absolute;left:.15em;top:.7em;width:.55em;height:.55em;border-radius:99px;background:#00873F}
.kc-doc .ProseMirror ol{list-style:decimal;padding-left:1.5em}
.kc-doc .ProseMirror li+li{margin-top:.5em}
.kc-doc .ProseMirror li>p{display:inline}
.kc-doc .ProseMirror blockquote{border:2px solid #10201a;background:#BDEB3B;color:#10201a;border-radius:16px;padding:.8em 1.1em;font-weight:600}
.kc-doc .ProseMirror a{color:#00733a;text-decoration:underline;text-underline-offset:3px}
.kc-doc .ProseMirror img{max-width:100%;border-radius:16px;display:block}
.kc-doc .ProseMirror img.ProseMirror-selectednode{outline:3px solid #00873F}
.kc-doc .ProseMirror hr{border-color:var(--border-base)}
.kc-doc .ProseMirror table{border-collapse:collapse;width:100%;font-size:15px;table-layout:fixed}
.kc-doc .ProseMirror td,.kc-doc .ProseMirror th{border:1px solid var(--border-strong);padding:.5em .8em;text-align:left;vertical-align:top}
.kc-doc .ProseMirror th{background:#e3f4e8;color:#10201a;font-weight:700}
`

type Mode = "doc" | "markdown"

/**
 * The article box. "Document" is a writing surface like Google Docs (a toolbar for headings, bold, lists and links; text pasted
 * from Google Docs or Word keeps its headings, lists, links and tables); "Markdown" is the plain text underneath, for people who
 * want it. The post is stored as Markdown either way, which is what the shop's pages read.
 */
export default function ArticleEditor({ value, onChange, lang = "en" }: { value: string; onChange: (v: string) => void; lang?: "en" | "bn" }) {
  const [mode, setMode] = useState<Mode>("doc")
  const [uploading, setUploading] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const last = useRef(value) // the Markdown the editor last gave out, so a value that changes from outside is told apart
  const ed = useRef<Editor | null>(null)

  const insertImage = async (file?: File) => {
    if (!file || !ed.current) return
    setUploading(true)
    try {
      const src = await uploadImage(file)
      ed.current.chain().focus().setImage({ src, alt: file.name.replace(/\.[^.]+$/, "") }).run()
      toast.success("Image added")
    } catch (e: any) {
      toast.error("Upload failed", { description: e?.message })
    } finally {
      setUploading(false)
    }
  }

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false }, underline: false, strike: false, code: false, codeBlock: false }),
      Image,
      Table,
      TableRow,
      TableHeader,
      TableCell,
      Markdown,
    ],
    content: value,
    contentType: "markdown",
    editorProps: {
      attributes: { "aria-label": "Article" },
      transformPastedHTML: (html) => {
        const r = tidyPastedHtml(html)
        if (r.boldHeadings) toast.success(`${r.boldHeadings} bold line${r.boldHeadings === 1 ? "" : "s"} made into headings`, { description: "Press Ctrl+Z to undo the whole paste." })
        if (r.droppedImages) toast.warning("Pictures were not copied", { description: "Pictures in a document cannot be kept. Add them with the Image button." })
        return r.html
      },
      handlePaste: (_view, event) => {
        const file = Array.from(event.clipboardData?.files ?? []).find((f) => f.type.startsWith("image/"))
        if (file) { event.preventDefault(); void insertImage(file); return true }
        const html = event.clipboardData?.getData("text/html")
        const text = event.clipboardData?.getData("text/plain") ?? ""
        if (!html && text.length >= 300 && ed.current) {
          // plain text (Notepad, a chat, an e-mail): the same tidy-up as the Tidy button gives it headings and lists
          const cleaned = cleanMarkdown(text)
          event.preventDefault()
          ed.current.commands.insertContent(cleaned, { contentType: "markdown" })
          return true
        }
        return false
      },
      handleDrop: (_view, event) => {
        const file = Array.from((event as DragEvent).dataTransfer?.files ?? []).find((f) => f.type.startsWith("image/"))
        if (!file) return false
        event.preventDefault()
        void insertImage(file)
        return true
      },
    },
    onUpdate: ({ editor }) => {
      const md = editor.getMarkdown()
      last.current = md
      onChange(md)
    },
  })
  ed.current = editor

  // text changed from outside (a post that loads late, the Markdown view, Tidy): show it
  useEffect(() => {
    if (!editor || value === last.current) return
    last.current = value
    editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false })
  }, [value, editor])

  const s = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      style: !e ? "p" : e.isActive("heading", { level: 2 }) ? "h2" : e.isActive("heading", { level: 3 }) ? "h3" : "p",
      bold: !!e?.isActive("bold"),
      italic: !!e?.isActive("italic"),
      link: !!e?.isActive("link"),
      bullet: !!e?.isActive("bulletList"),
      ordered: !!e?.isActive("orderedList"),
      quote: !!e?.isActive("blockquote"),
      canUndo: !!e?.can().undo(),
      canRedo: !!e?.can().redo(),
    }),
  })

  const run = editor?.chain().focus()
  const btn = (on: boolean) =>
    `flex h-8 min-w-8 items-center justify-center rounded px-2 text-[13px] font-semibold outline-hidden focus-visible:shadow-borders-focus disabled:opacity-40 ${on ? "bg-ui-bg-base text-ui-fg-base shadow-xs" : "text-ui-fg-subtle hover:bg-ui-bg-base hover:text-ui-fg-base"}`

  const setLink = () => {
    if (!editor) return
    const prev = editor.getAttributes("link").href as string | undefined
    const url = window.prompt("Link address (leave empty to remove the link)", prev || "https://")
    if (url === null) return
    if (url.trim() === "" || url.trim() === "https://") editor.chain().focus().unsetLink().run()
    else editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run()
  }

  const tidyAll = () => {
    if (!editor) return
    const before = editor.getMarkdown()
    const after = cleanMarkdown(before)
    if (after.trim() === before.trim()) return void toast.info("Nothing to tidy", { description: "Headings and lists already look right." })
    editor.commands.setContent(after, { contentType: "markdown" }) // fires onUpdate
    toast.success("Text tidied", { action: { label: "Undo", altText: "Put the text back as it was", onClick: () => { editor.commands.undo() } } })
  }

  return (
    <div className="overflow-hidden rounded-lg border border-ui-border-base">
      <style>{DOC_CSS}</style>
      <div className="flex flex-wrap items-center gap-1 border-b border-ui-border-base bg-ui-bg-subtle px-2 py-1.5">
        {mode === "doc" && (
          <>
            <select
              aria-label="Text style"
              value={s?.style ?? "p"}
              onChange={(e) => {
                const v = e.target.value
                if (!run) return
                if (v === "p") run.setParagraph().run()
                else run.setHeading({ level: v === "h2" ? 2 : 3 }).run()
              }}
              className="h-8 rounded border border-ui-border-base bg-ui-bg-base px-2 text-[13px] font-semibold text-ui-fg-base outline-hidden focus-visible:shadow-borders-focus"
            >
              <option value="p">Normal text</option>
              <option value="h2">Heading</option>
              <option value="h3">Sub-heading</option>
            </select>
            <button type="button" title="Bold (Ctrl+B)" className={btn(!!s?.bold)} onClick={() => run?.toggleBold().run()}><b>B</b></button>
            <button type="button" title="Italic (Ctrl+I)" className={btn(!!s?.italic)} onClick={() => run?.toggleItalic().run()}><i>I</i></button>
            <button type="button" title="Link" className={btn(!!s?.link)} onClick={setLink}>Link</button>
            <button type="button" title="Bulleted list" className={btn(!!s?.bullet)} onClick={() => run?.toggleBulletList().run()}>• List</button>
            <button type="button" title="Numbered list" className={btn(!!s?.ordered)} onClick={() => run?.toggleOrderedList().run()}>1. List</button>
            <button type="button" title="Quote" className={btn(!!s?.quote)} onClick={() => run?.toggleBlockquote().run()}>Quote</button>
            <button type="button" title="Divider" className={btn(false)} onClick={() => run?.setHorizontalRule().run()}>—</button>
            <Button size="small" variant="transparent" type="button" isLoading={uploading} onClick={() => fileInput.current?.click()}>Image</Button>
            <input ref={fileInput} type="file" accept="image/*" className="hidden" onChange={(e) => { void insertImage(e.target.files?.[0] ?? undefined); e.target.value = "" }} />
            <span className="mx-1 h-5 w-px bg-ui-border-base" aria-hidden />
            <button type="button" title="Undo (Ctrl+Z)" className={btn(false)} disabled={!s?.canUndo} onClick={() => run?.undo().run()}>Undo</button>
            <button type="button" title="Redo (Ctrl+Shift+Z)" className={btn(false)} disabled={!s?.canRedo} onClick={() => run?.redo().run()}>Redo</button>
            <button type="button" title="Fix headings and lists in the whole article" className={btn(false)} onClick={tidyAll}>Tidy</button>
          </>
        )}
        <div className="ml-auto flex rounded-md bg-ui-bg-base p-0.5">
          {([["doc", "Document"], ["markdown", "Markdown"]] as [Mode, string][]).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`rounded px-2.5 py-1 text-xs font-medium ${mode === m ? "bg-ui-bg-component text-ui-fg-base shadow-xs" : "text-ui-fg-muted"}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {mode === "doc" ? (
        <div className="kc-doc relative max-h-[760px] overflow-y-auto bg-ui-bg-base" lang={lang}>
          {editor?.isEmpty && (
            <Text size="small" className="pointer-events-none absolute left-1/2 top-5 w-full max-w-[720px] -translate-x-1/2 px-2 text-ui-fg-muted">
              Start writing, or paste from Google Docs or Word. Headings, lists and links come with it.
            </Text>
          )}
          <EditorContent editor={editor} />
        </div>
      ) : (
        <MarkdownEditor value={value} onChange={onChange} lang={lang} embedded />
      )}
    </div>
  )
}

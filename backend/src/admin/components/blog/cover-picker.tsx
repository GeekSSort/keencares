import { Photo, Trash } from "@medusajs/icons"
import { Button, Text, toast } from "@medusajs/ui"
import { useRef, useState } from "react"
import { uploadImage } from "../../lib/blog"

/** The post's cover picture: a quiet "add" row until there is one, then the picture with Change and Remove. Click or drop a file. */
export default function CoverPicker({ value, onChange }: { value: string; onChange: (url: string) => void }) {
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)

  const upload = async (file?: File) => {
    if (!file) return
    setBusy(true)
    try {
      onChange(await uploadImage(file))
    } catch (e: any) {
      toast.error("The picture could not be uploaded", { description: e?.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      {value ? (
        <div className="group relative overflow-hidden rounded-xl border border-ui-border-base">
          <img src={value} alt="Cover" className="max-h-[260px] w-full bg-ui-bg-subtle object-contain" />
          <div className="absolute right-2 top-2 flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
            <Button size="small" variant="secondary" type="button" isLoading={busy} onClick={() => input.current?.click()}>Change</Button>
            <Button size="small" variant="secondary" type="button" aria-label="Remove cover picture" onClick={() => onChange("")}><Trash /></Button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => { e.preventDefault(); void upload(e.dataTransfer.files?.[0]) }}
          className="flex w-full items-center gap-3 rounded-xl border border-dashed border-ui-border-strong px-4 py-3 text-left text-ui-fg-subtle outline-hidden transition-colors hover:bg-ui-bg-subtle focus-visible:shadow-borders-focus"
        >
          <Photo />
          <span>
            <Text size="small" weight="plus" className="text-ui-fg-base">{busy ? "Uploading…" : "Add a cover picture"}</Text>
            <Text size="xsmall" className="text-ui-fg-muted">It shows at the top of the post and on the blog list. Click, or drop a picture here.</Text>
          </span>
        </button>
      )}
      <input ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = "" }} />
    </div>
  )
}

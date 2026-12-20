import { Button, Text, toast } from "@medusajs/ui"
import { useState } from "react"
import { T, useT } from "../lib/lang"
import { uploadImage } from "../lib/blog"

/**
 * A picture with Choose / Change / Remove. `onSave` stores the address ("" removes it) and throws when it cannot; the picker uploads
 * the file first, so the caller only ever sees a finished address. `prepare` changes the file before it is uploaded (resize, cut out).
 */
export default function PicturePicker({ url, onSave, wide = false, prepare }: { url: string; onSave: (next: string) => Promise<void>; wide?: boolean; prepare?: (f: File) => Promise<File> }) {
  const t = useT()
  const [busy, setBusy] = useState(false)

  const run = async (work: () => Promise<string>, failed: string) => {
    setBusy(true)
    try {
      await onSave(await work())
    } catch (e: any) {
      toast.error(failed, { description: e.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-4">
      <div className={`flex h-[120px] items-center justify-center overflow-hidden rounded-lg bg-ui-bg-subtle ${wide ? "w-[200px]" : "w-[136px]"}`}>
        {url ? <img src={url} alt="" className="max-h-full max-w-full object-contain" /> : <Text size="xsmall" className="text-ui-fg-muted"><T en="No picture" bn="ছবি নেই" /></Text>}
      </div>
      <div className="flex gap-2">
        <label className={`inline-flex h-8 cursor-pointer items-center rounded-md bg-ui-button-neutral px-3 text-sm font-medium shadow-buttons-neutral hover:bg-ui-button-neutral-hover ${busy ? "pointer-events-none opacity-50" : ""}`}>
          {busy ? t("Working…", "অপেক্ষা করুন…") : url ? t("Change picture", "ছবি বদলান") : t("Choose a picture", "ছবি বেছে নিন")}
          <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) run(async () => uploadImage(prepare ? await prepare(f) : f), t("Upload failed", "আপলোড হয়নি")) }} />
        </label>
        {url && <Button variant="secondary" size="small" disabled={busy} onClick={() => run(async () => "", t("Not saved", "সেভ হয়নি"))}><T en="Remove" bn="সরান" /></Button>}
      </div>
    </div>
  )
}

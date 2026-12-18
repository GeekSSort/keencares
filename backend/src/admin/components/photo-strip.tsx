import { Trash } from "@medusajs/icons"
import { Text } from "@medusajs/ui"
import { useRef } from "react"
import { T, useT } from "../lib/lang"

/**
 * A product's photos in one row: up to `max`, the first one is the main photo (the one on the shop's cards and the till).
 * Click the add tile or drop pictures on it; "Make main" moves a photo to the front; the bin removes one.
 */
export default function PhotoStrip({ photos, busy, onAdd, onChange, max = 6 }: { photos: string[]; busy: boolean; onAdd: (files: File[]) => void; onChange: (photos: string[]) => void; max?: number }) {
  const t = useT()
  const input = useRef<HTMLInputElement>(null)
  const room = max - photos.length
  return (
    <div className="space-y-1.5">
      <Text size="small" weight="plus"><T en="Photos" bn="ছবি" /></Text>
      <div className="flex flex-wrap gap-2">
        {photos.map((url, i) => (
          <div key={url} className="group relative h-20 w-20 overflow-hidden rounded-xl bg-ui-bg-subtle shadow-borders-base">
            <img src={url} alt="" className="h-full w-full object-contain" />
            {i === 0 ? (
              <span className="absolute left-1 top-1 rounded bg-ui-tag-green-bg px-1 text-[10px] font-semibold text-ui-tag-green-text"><T en="Main" bn="মূল" /></span>
            ) : (
              <button type="button" onClick={() => onChange([url, ...photos.filter((x) => x !== url)])} className="absolute inset-x-0 bottom-0 bg-black/55 py-0.5 text-[10px] font-medium text-white opacity-0 transition-opacity focus-visible:opacity-100 group-hover:opacity-100">
                <T en="Make main" bn="মূল করুন" />
              </button>
            )}
            <button type="button" aria-label={t("Remove this photo", "ছবিটি সরান")} onClick={() => onChange(photos.filter((x) => x !== url))} className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-ui-bg-base/90 text-ui-fg-subtle shadow-xs opacity-0 transition-opacity hover:text-ui-fg-error focus-visible:opacity-100 group-hover:opacity-100">
              <Trash className="h-3 w-3" />
            </button>
          </div>
        ))}
        {room > 0 && (
          <button
            type="button"
            onClick={() => input.current?.click()}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); onAdd(Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith("image/")).slice(0, room)) }}
            className="flex h-20 w-20 flex-col items-center justify-center gap-0.5 rounded-xl border border-dashed border-ui-border-strong px-1 text-center text-ui-fg-subtle outline-hidden hover:bg-ui-bg-subtle focus-visible:shadow-borders-focus"
          >
            <span className="text-[20px] leading-none">+</span>
            <span className="text-[11px] leading-tight">{busy ? t("Uploading", "আপলোড হচ্ছে") : photos.length ? t("Add more", "আরও দিন") : t("Add photos", "ছবি দিন")}</span>
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/*" multiple className="sr-only" aria-label={t("Product photos", "পণ্যের ছবি")} onChange={(e) => { onAdd(Array.from(e.target.files ?? []).slice(0, room)); e.target.value = "" }} />
      <Text size="xsmall" className="text-ui-fg-muted"><T en="Pick several at once. The first one is the main photo on the shop. Each photo is fitted to a 1200 × 1200 square for you." bn="একসঙ্গে কয়েকটি বেছে নিন। প্রথমটি দোকানের মূল ছবি। প্রতিটি ছবি নিজে থেকেই 1200 × 1200 বর্গে বসে যায়।" /></Text>
    </div>
  )
}

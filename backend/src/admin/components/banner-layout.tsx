import { Text } from "@medusajs/ui"
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react"
import { OFF_HOME, OTHER_PLACES, PAGE_MAP, SPOTS, drawnAs, type Place } from "../lib/banner-places"
import { imageFiles } from "../lib/file-drop"
import { useLang, useT } from "../lib/lang"

export type LayoutBanner = { id: string; title: string; image: string; placement: Place; active: boolean; rank: number }

/**
 * The home page as a board, the way a shop builder shows it: the parts of the page top to bottom, and in each place the banners that
 * show there now. Drag a banner to another place to move it (it saves at once); tap one to change it; drop a picture file on any place to
 * start a new banner there. The big slider is part 1 of the page and is only drawn here; menu words can only move between menu places.
 */
export function BannerLayout({ banners, onMove, onOpen, onAddAt }: {
  banners: LayoutBanner[]
  onMove: (b: LayoutBanner, to: Place) => void
  onOpen: (b: LayoutBanner) => void
  onAddAt: (place: Place, file?: File) => void
}) {
  const t = useT()
  const lang = useLang()
  const label = (w: { en: string; bn: string }) => (lang === "bn" ? w.bn : w.en)
  const [drag, setDrag] = useState<{ b: LayoutBanner; x: number; y: number; dx: number; dy: number; pointer: number; moved: boolean; over: Place | null } | null>(null)
  const [fileOver, setFileOver] = useState<Place | null>(null)
  const board = useRef<HTMLDivElement>(null)

  const inPlace = (p: Place) => banners.filter((b) => drawnAs(b.placement) === p).sort((a, b) => a.rank - b.rank)
  const lost = banners.filter((b) => OFF_HOME.includes(b.placement))
  // a menu word has no picture, so it moves only to the menu; a picture never moves into the menu
  const fits = (b: LayoutBanner, to: Place) => (b.placement === "pill") === (to === "pill")

  /** the place under the pointer: the zones carry data-place; the dragged chip ignores the pointer while held */
  const placeAt = (x: number, y: number): Place | null => {
    const el = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-place]")
    return (el?.dataset.place as Place) || null
  }
  const grab = (e: RPointerEvent<HTMLButtonElement>, b: LayoutBanner) => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    setDrag({ b, x: e.clientX, y: e.clientY, dx: 0, dy: 0, pointer: e.pointerId, moved: false, over: null })
  }
  const follow = (e: RPointerEvent) => {
    if (!drag || e.pointerId !== drag.pointer) return
    const dx = e.clientX - drag.x
    const dy = e.clientY - drag.y
    const moved = drag.moved || Math.hypot(dx, dy) > 5 // a small wobble is still a tap
    setDrag({ ...drag, dx, dy, moved, over: moved ? placeAt(e.clientX, e.clientY) : null })
  }
  const letGo = (e: RPointerEvent) => {
    if (!drag || e.pointerId !== drag.pointer) return
    const { b, moved, over } = drag
    setDrag(null)
    if (!moved) return onOpen(b)
    if (over && drawnAs(over) !== drawnAs(b.placement) && fits(b, over)) onMove(b, over)
  }
  useEffect(() => {
    if (!drag) return
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setDrag(null) }
    document.addEventListener("keydown", esc)
    return () => document.removeEventListener("keydown", esc)
  }, [!!drag])

  /** one banner on the board: its picture (or the menu word), dragged by itself */
  const chip = (b: LayoutBanner) => {
    const held = drag?.b.id === b.id && drag.moved
    return (
      <button
        key={b.id}
        type="button"
        onPointerDown={(e) => grab(e, b)}
        onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen(b) } }}
        title={b.title}
        aria-label={t(`${b.title}: drag to another place, or press to change it`, `${b.title}: অন্য জায়গায় টেনে নিন, বা চেপে বদলান`)}
        style={held ? { translate: `${drag!.dx}px ${drag!.dy}px`, zIndex: 30, pointerEvents: "none", boxShadow: "0 14px 30px -10px rgba(13,51,29,.45)", scale: "1.04" } : undefined}
        className={`relative flex min-w-0 cursor-grab touch-none select-none items-center gap-2 rounded-md bg-ui-bg-base p-1 pr-2 text-left shadow-borders-base outline-hidden [-webkit-user-select:none] hover:shadow-borders-interactive-with-active focus-visible:shadow-borders-focus active:cursor-grabbing ${b.active ? "" : "opacity-60"}`}
      >
        {b.image
          ? <img src={b.image} alt="" draggable={false} className="h-7 w-14 shrink-0 rounded-[3px] object-cover" />
          : <span className="shrink-0 rounded-full bg-[#E0FA58] px-2 py-0.5 text-[11px] font-semibold text-[#0E281A]">{b.title}</span>}
        {b.image && <span className="truncate text-[12px] font-medium text-ui-fg-base">{b.title}</span>}
      </button>
    )
  }

  /** a place on the board: takes a dragged banner or a dropped picture file */
  const zone = (p: Place, name: string, extra = "") => {
    const list = inPlace(p)
    const target = drag?.moved && drag.over === p && drawnAs(drag.b.placement) !== p
    const ok = target && fits(drag!.b, p)
    const lit = fileOver === p || ok
    return (
      <div
        key={p}
        data-place={p}
        onDragEnter={(e) => { if (Array.from(e.dataTransfer.types).includes("Files") && p !== "pill") { e.preventDefault(); setFileOver(p) } }}
        onDragOver={(e) => { if (Array.from(e.dataTransfer.types).includes("Files") && p !== "pill") { e.preventDefault(); e.dataTransfer.dropEffect = "copy" } }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setFileOver((f) => (f === p ? null : f)) }}
        onDrop={(e) => { if (p === "pill") return; e.preventDefault(); setFileOver(null); onAddAt(p, imageFiles(e.dataTransfer.files)[0]) }}
        className={`rounded-lg border-2 border-dashed px-2 py-1.5 transition-colors ${lit ? "border-[#00873F] bg-[#00873F]/15" : target ? "border-ui-tag-red-border bg-ui-tag-red-bg" : list.length ? "border-[#00873F]/50 bg-[#00873F]/[0.06]" : "border-ui-border-base"} ${extra}`}
      >
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-[#0D331D] dark:text-ui-fg-base">{name}</span>
          {target && <span className="shrink-0 text-[10px] font-semibold text-[#00873F]">{ok ? t("Let go to move here", "ছেড়ে দিন, এখানে যাবে") : t("Not for this banner", "এই ব্যানারের জন্য নয়")}</span>}
          {!target && !list.length && <button type="button" onClick={() => onAddAt(p)} className="shrink-0 rounded px-1 text-[11px] font-medium text-ui-fg-interactive outline-hidden hover:underline focus-visible:shadow-borders-focus">+ {t("Add", "যোগ")}</button>}
        </div>
        {!!list.length && <div className="mt-1.5 grid gap-1.5">{list.map(chip)}</div>}
      </div>
    )
  }

  return (
    <div ref={board} onPointerMove={follow} onPointerUp={letGo} onPointerCancel={() => setDrag(null)} className="space-y-3">
      <div className="rounded-xl border border-ui-border-base bg-ui-bg-subtle p-2.5">
        <p className="mb-2 flex items-center justify-between text-[11px] font-medium uppercase tracking-wide text-ui-fg-muted">
          <span>{t("Home page, top to bottom", "হোম পেজ, ওপর থেকে নিচে")}</span>
          <span className="normal-case tracking-normal">{t("Drag to move · tap to change", "টেনে সরান · চেপে বদলান")}</span>
        </p>
        <div className="space-y-1.5">
          {PAGE_MAP.map((b, i) =>
            b.kind === "section" ? (
              <div key={i} className="flex h-6 items-center justify-center rounded-md bg-[#0D331D]/[0.08] text-[10px] text-ui-fg-subtle" aria-hidden>{label(b.label)}</div>
            ) : b.place === "hero" ? (
              <div key={i} className="flex h-10 items-center justify-center rounded-md bg-[#0D331D]/[0.08] text-[10px] text-ui-fg-subtle">{t("Big slider (part 1 above)", "বড় স্লাইডার (ওপরের ১ নম্বর অংশ)")}</div>
            ) : (
              zone(b.place, label(SPOTS[b.place].name))
            )
          )}
        </div>
      </div>
      <div>
        <Text size="xsmall" className="mb-1.5 uppercase tracking-wide text-ui-fg-muted"><span>{t("Not on the home page", "হোম পেজে নয়")}</span></Text>
        <div className="grid gap-1.5 sm:grid-cols-2">{OTHER_PLACES.map((p) => zone(p, label(SPOTS[p].name)))}</div>
      </div>
      {!!lost.length && (
        <div className="rounded-lg bg-ui-tag-orange-bg p-2">
          <Text size="xsmall" className="mb-1.5 text-ui-tag-orange-text"><span>{t("Showing nowhere (that part left the home page): drag these to a place", "কোথাও দেখাচ্ছে না (ওই অংশ হোম পেজে নেই): এগুলো কোনো জায়গায় টেনে দিন")}</span></Text>
          <div className="grid gap-1.5">{lost.map(chip)}</div>
        </div>
      )}
    </div>
  )
}

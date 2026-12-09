"use client"

import { useEffect, useRef, useState } from "react"
import { useT } from "@lib/i18n/client"
import { photoSource, saveHref, saveName } from "@lib/util/photo-save"

/**
 * A product photo is any picture inside the one background every product photo sits on (`bg-blk-photo`, see CLAUDE.md), or
 * inside a box marked `data-product-photo` (the product page's gallery, which sets that colour inline).
 */
const productPhoto = (target: EventTarget | null): HTMLImageElement | null => {
  if (!(target instanceof HTMLImageElement)) return null
  return target.closest(".bg-blk-photo, [data-product-photo]") ? target : null
}

/**
 * Right-click on a product photo opens this small menu instead of the browser's; "Save image" downloads the copy with the
 * KeenCares pattern on it (`/api/photo`). Dragging a product photo out of the page is off. Everything else (links on the
 * photo, hover, other pictures) is left alone. See lib/util/photo-save.ts for what it does and does not stop.
 */
export default function PhotoGuard() {
  const t = useT()
  const [menu, setMenu] = useState<{ x: number; y: number; source: string } | null>(null)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onMenu = (e: MouseEvent) => {
      const img = productPhoto(e.target)
      if (!img) return
      const source = photoSource(img.currentSrc || img.src, location.origin)
      if (!source) return
      e.preventDefault()
      setMenu({ x: Math.min(e.clientX, innerWidth - 200), y: Math.min(e.clientY, innerHeight - 60), source })
    }
    const onDrag = (e: DragEvent) => {
      if (productPhoto(e.target)) e.preventDefault()
    }
    document.addEventListener("contextmenu", onMenu, true)
    document.addEventListener("dragstart", onDrag, true)
    return () => {
      document.removeEventListener("contextmenu", onMenu, true)
      document.removeEventListener("dragstart", onDrag, true)
    }
  }, [])

  useEffect(() => {
    if (!menu) return
    box.current?.querySelector("a")?.focus()
    const close = (e: Event) => {
      if (e instanceof PointerEvent && box.current?.contains(e.target as Node)) return
      setMenu(null)
    }
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenu(null)
    document.addEventListener("pointerdown", close, true)
    window.addEventListener("scroll", close, true)
    window.addEventListener("resize", close)
    window.addEventListener("blur", close)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", close, true)
      window.removeEventListener("scroll", close, true)
      window.removeEventListener("resize", close)
      window.removeEventListener("blur", close)
      document.removeEventListener("keydown", onKey)
    }
  }, [menu])

  if (!menu) return null
  return (
    <div
      ref={box}
      role="menu"
      style={{ left: menu.x, top: menu.y }}
      className="fixed z-[2147483000] min-w-[180px] rounded-xl border border-blk-ink/15 bg-white p-1 text-[14px] text-blk-ink shadow-[0_8px_24px_rgba(0,0,0,0.18)]"
    >
      <a
        role="menuitem"
        href={saveHref(menu.source)}
        download={saveName(menu.source)}
        onClick={() => setMenu(null)}
        className="block rounded-lg px-3 py-2 outline-none hover:bg-blk-paper focus-visible:bg-blk-paper"
      >
        {t("Save image", "ছবি সেভ করুন")}
      </a>
    </div>
  )
}

"use client"

import { Icon } from "@modules/common/icons/kc-icons"
import NativeDialog from "@modules/common/components/native-dialog"
import { useT } from "@lib/i18n/client"
import React, { useId, useRef } from "react"

/**
 * iOS-style bottom sheet on a native modal `<dialog>` (see `NativeDialog`): scrim, grabber, swipe down to close, Esc and the back
 * gesture to close, the page behind inert and not scrolling. Content scrolls; footer stays pinned above the home indicator.
 */
export default function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean
  onClose: () => void
  title?: React.ReactNode
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  const t = useT()
  const titleId = useId()
  const drag = useRef<{ y: number; dy: number; el: HTMLDialogElement } | null>(null)

  if (!open) return null

  const start = (e: React.TouchEvent) => {
    const el = (e.currentTarget as HTMLElement).closest("dialog")
    if (el) drag.current = { y: e.touches[0].clientY, dy: 0, el }
  }
  const move = (e: React.TouchEvent) => {
    const d = drag.current
    if (!d) return
    d.dy = Math.max(0, e.touches[0].clientY - d.y)
    d.el.style.transform = `translateY(${d.dy}px)`
  }
  const end = () => {
    const d = drag.current
    if (!d) return
    const far = d.dy > 90
    d.el.style.transition = "transform .25s cubic-bezier(0.16,1,0.3,1)"
    d.el.style.transform = far ? "translateY(100%)" : ""
    drag.current = null
    if (far) setTimeout(() => d.el.close(), 180)
    setTimeout(() => { d.el.style.transition = "" }, 260)
  }

  return (
    <NativeDialog
      onClose={onClose}
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : t("Options", "অপশন")}
      className="mt-auto max-h-[88dvh] w-full flex-col rounded-t-[22px] bg-white text-blk-ink outline-none backdrop:bg-[#0A110D]/45 open:flex motion-safe:animate-[kc-sheet-up_.38s_cubic-bezier(0.16,1,0.3,1)] small:mx-auto small:w-[440px]"
    >
      <div onTouchStart={start} onTouchMove={move} onTouchEnd={end} className="shrink-0 touch-none">
        <div className="mx-auto mt-2 h-[5px] w-9 rounded-full bg-blk-ink/20" aria-hidden />
        <div className="flex items-center justify-between px-4 pb-2 pt-3">
          <p id={titleId} className="text-[20px] font-extrabold">{title}</p>
          <button type="button" onClick={(e) => e.currentTarget.closest("dialog")?.close()} aria-label={t("Close", "বন্ধ করুন")} className="-mr-1 flex h-9 w-9 items-center justify-center rounded-full bg-blk-paper text-blk-ink/70 active:bg-blk-ink/10">
            <Icon name="x" size={18} />
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">{children}</div>
      {footer && <div className="shrink-0 border-t border-blk-ink/10 px-4 pb-[max(env(safe-area-inset-bottom),14px)] pt-3">{footer}</div>}
      {!footer && <div className="shrink-0 pb-[env(safe-area-inset-bottom)]" />}
    </NativeDialog>
  )
}

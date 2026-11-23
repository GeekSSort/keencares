"use client"

import { useEffect, useRef } from "react"
import { createPortal } from "react-dom"

type Props = Omit<React.DialogHTMLAttributes<HTMLDialogElement>, "onClose" | "open"> & {
  /** called when the dialog has closed itself (Esc, the phone's back gesture, a tap outside, or `dialog.close()`); the parent stops rendering it */
  onClose: () => void
  /**
   * What closes it besides a button: `any` = Esc, back gesture and a tap outside (default); `closerequest` = Esc and back gesture only;
   * `none` = only the page's own code. Where the browser does not know `closedby` (Safari) a tap outside is added by hand for `any`.
   */
  closedBy?: "any" | "closerequest" | "none"
}

/**
 * The shop's one overlay: a native `<dialog>` opened as a modal (`showModal()`), as Chrome's modern web guidance (`dialog`) asks.
 * The browser gives it the top layer (no z-index), an inert page behind it, focus held inside and returned to the button that opened it,
 * Esc and the back gesture, and `::backdrop` (style it with Tailwind's `backdrop:`). So there is no focus trap, no `inert`, no Esc
 * handler and no `overflow: hidden` on the body here: scroll containment is the CSS in globals.css ("dialogs").
 *
 * Render it only while it is open (it opens on mount and tells the parent when it closed). It is portalled into `<body>`. It has no look of its own except a reset
 * (`.kc-dialog` in globals.css: no border, padding, margin or max size, transparent, a 50% ink scrim; zero specificity, so every
 * utility class wins): give it a background, size and place with `className`, and use `open:flex` rather than
 * `flex`, so the closed state is never overridden. Mark the control to focus first with `autoFocus`; with none, the browser picks the
 * first focusable element. Do not add `role="dialog"` or `aria-modal`: a modal `<dialog>` already has both. Name it with
 * `aria-labelledby` or `aria-label`.
 */
export default function NativeDialog({ onClose, closedBy = "any", className = "", children, ...rest }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const closed = useRef(onClose)
  useEffect(() => { closed.current = onClose }, [onClose])

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (!d.open) d.showModal()
    // `close` fires a moment after the dialog closed. React (dev) runs this effect, cleans up and runs it again, and the first run's
    // close would reach the second run's listener: a dialog that is open again is not a closed one, so ignore that event.
    const onNativeClose = () => { if (!d.open) closed.current() }
    d.addEventListener("close", onNativeClose)

    // Safari has no `closedby`: press and release both outside the dialog's box close it (a selection drag that ends outside does not)
    let removeOutside: (() => void) | undefined
    if (closedBy === "any" && !("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = d.getBoundingClientRect()
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
      }
      let pressed = false
      const down = (e: PointerEvent) => { pressed = outside(e) }
      const up = (e: PointerEvent) => { if (pressed && outside(e)) d.close() }
      d.addEventListener("pointerdown", down)
      d.addEventListener("pointerup", up)
      removeOutside = () => { d.removeEventListener("pointerdown", down); d.removeEventListener("pointerup", up) }
    }

    return () => {
      d.removeEventListener("close", onNativeClose)
      removeOutside?.()
      if (d.open) d.close()
    }
  }, [closedBy])

  // Rendered into <body>, not where the opener sits: a dialog inherits text styles (white-space, text-align, size) from its DOM
  // parents even in the top layer (the header's bag button has `white-space: nowrap`, which stopped the bag's product names
  // wrapping), and one inside a `display: none` block (a phone-only section) is not drawn at all.
  if (typeof document === "undefined") return null
  return createPortal(
    <dialog
      ref={ref}
      // `closedby` is new HTML: React passes it through as an attribute, the types do not know it yet
      {...({ closedby: closedBy } as object)}
      className={`kc-dialog ${className}`}
      {...rest}
    >
      {children}
    </dialog>,
    document.body
  )
}

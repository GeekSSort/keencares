import { RefObject, useEffect } from "react"

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, iframe, video[controls], [tabindex]:not([tabindex="-1"])'

/** Keeps Tab inside an open dialog, moves focus into it, and hands focus back to where it was on close. */
export function useFocusTrap(ref: RefObject<HTMLElement | null>, active = true) {
  useEffect(() => {
    const box = ref.current
    if (!active || !box) return
    const before = document.activeElement as HTMLElement | null
    const items = () => Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null)
    if (!box.contains(document.activeElement)) (items()[0] || box).focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return
      const list = items()
      if (!list.length) return e.preventDefault()
      const first = list[0]
      const last = list[list.length - 1]
      const at = document.activeElement
      if (e.shiftKey ? at === first || !box.contains(at) : at === last || !box.contains(at)) {
        e.preventDefault()
        ;(e.shiftKey ? last : first).focus()
      }
    }
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("keydown", onKey)
      before?.focus?.()
    }
  }, [ref, active])
}

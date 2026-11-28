import { useEffect, useRef } from "react"
import { usePhone } from "../components/kc"

// how many steps are open right now (React may mount, unmount and mount again in one go)
let open = 0

/**
 * On a phone, a form or panel opened over a page is a step of its own: the phone's Back button and the top bar's arrow close it, instead of
 * leaving the page and losing what was typed. The step gets one history entry (theme/mobile-shell.js reads __KC_BACK__ / __KC_TITLE__ and
 * takes the tab bar away while a step is open). Closing it from its own Save or Cancel takes that entry back out.
 */
export function usePhoneStep(on: boolean, title: string, close: () => void) {
  const phone = usePhone()
  const closer = useRef(close)
  closer.current = close
  useEffect(() => {
    if (!on || !phone) return
    const w = window as any
    const mine = () => !!(history.state as any)?.kcStep
    if (!mine()) history.pushState({ kcStep: true }, "")
    open++
    const onPop = () => closer.current()
    window.addEventListener("popstate", onPop)
    const before = { back: w.__KC_BACK__, title: w.__KC_TITLE__ }
    w.__KC_BACK__ = () => history.back()
    w.__KC_TITLE__ = title
    return () => {
      open--
      window.removeEventListener("popstate", onPop)
      w.__KC_BACK__ = before.back ?? null
      w.__KC_TITLE__ = before.title ?? null
      // after this turn: a re-mount has counted itself again, and a move to another page has already left our entry behind
      setTimeout(() => { if (!open && mine()) history.back() }, 0)
    }
  }, [on, phone, title])
}

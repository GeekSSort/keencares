import { Button } from "@medusajs/ui"
import { useEffect, useRef } from "react"
import { T, useT } from "../../lib/lang"
import { printUrl } from "../../lib/kc"
import { receiptUrl } from "../../lib/print-prefs"

/**
 * The desktop app prints a receipt silently when it sees the print page being opened, and the phone app's printer prints the whole screen
 * rather than a frame, so both keep the page of its own. So does an admin reached on another address than its API: the server only lets
 * its own pages frame it.
 */
export const receiptNeedsOwnPage = (orderId: string) => {
  const w = window as any
  return !!w.kcDesktop || !!w.KcPrint || new URL(printUrl("receipt", [orderId]), location.href).origin !== location.origin
}

/** The receipt on a page of its own, fitted to this computer's printer (the desktop app prints it silently; elsewhere it prints itself). */
export const openReceiptPage = (orderId: string) => window.open(receiptUrl(orderId), "_blank", "noopener")

/**
 * The till's receipt over the till itself. The printer dialog opens on Print (Enter does it), or by itself once the receipt has loaded when
 * this computer is set to print straight after a sale (`auto`). `src` is the print page (a sale's receipt, or the test receipt).
 */
export function ReceiptPopup({ src, auto = false, onClose }: { src: string; auto?: boolean; onClose: () => void }) {
  const tt = useT()
  const dialog = useRef<HTMLDialogElement>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const first = useRef<HTMLButtonElement>(null)
  const done = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!dialog.current?.open) dialog.current?.showModal()
    first.current?.focus()
  }, [])

  const print = () => {
    frame.current?.contentWindow?.print()
    done.current?.focus()
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-label={tt("Receipt", "রসিদ")}
      className="kc-receipt-popup m-auto w-[min(360px,calc(100vw-24px))] rounded-xl bg-ui-bg-base p-0 text-ui-fg-base shadow-elevation-modal backdrop:bg-black/50">
      {/* the print page's own toolbar is taken out: the two buttons below do its job */}
      <iframe ref={frame} title={tt("Receipt", "রসিদ")} src={src} onLoad={() => { frame.current?.contentDocument?.querySelector(".toolbar")?.remove(); if (auto) setTimeout(print, 300) }}
        className="block h-[min(560px,65dvh)] w-full border-0 bg-white" />
      <div className="grid grid-cols-2 gap-2 p-3">
        <Button ref={first} type="button" className="h-12 w-full rounded-xl" onClick={print}><T en="Print" bn="ছাপুন" /></Button>
        <Button ref={done} type="button" variant="secondary" className="h-12 w-full rounded-xl" onClick={() => dialog.current?.close()}><T en="Close" bn="বন্ধ করুন" /></Button>
      </div>
    </dialog>
  )
}

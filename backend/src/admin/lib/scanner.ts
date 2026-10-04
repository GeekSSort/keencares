import { useEffect, useRef, useState } from "react"

/**
 * A USB barcode scanner in "serial port" mode (it does not type like a keyboard). Chrome and Edge can read it
 * directly (Web Serial). The cashier allows the device once with "Connect scanner"; after that the browser
 * remembers it and it reconnects by itself, also when it is unplugged and plugged back in.
 * A scanner in keyboard mode needs none of this: it types into the scan box.
 */
export function useScanner(onCode: (code: string) => void) {
  const serial = (navigator as any).serial
  const [on, setOn] = useState(false)
  const handler = useRef(onCode)
  handler.current = onCode
  const port = useRef<any>(null)
  const reader = useRef<any>(null)

  const open = async (p: any) => {
    if (port.current) return
    port.current = p
    try {
      await p.open({ baudRate: 9600 })
      // many scanners stay silent until the computer raises these two lines
      await p.setSignals({ dataTerminalReady: true, requestToSend: true }).catch(() => {})
      setOn(true)
      let text = ""
      let idle: ReturnType<typeof setTimeout> | undefined
      // a scan while the "Add a product" panel is open goes to its barcode box, whichever page opened it
      const deliver = (c: string) => (document.getElementById("ap-barcode") ? window.dispatchEvent(new CustomEvent("kc-scan", { detail: c })) : handler.current(c))
      const flush = () => { const c = text.trim(); text = ""; if (c) deliver(c) }
      const decoder = new TextDecoder()
      reader.current = p.readable.getReader()
      for (;;) {
        const { value, done } = await reader.current.read()
        if (done) break
        clearTimeout(idle)
        text += decoder.decode(value, { stream: true })
        // a scan usually ends with Enter (CR, LF or both)...
        const parts = text.split(/[\r\n]+/)
        text = parts.pop() || ""
        parts.map((c) => c.trim()).filter(Boolean).forEach(deliver)
        // ...but some scanners send only the digits, so a short silence also ends the scan
        if (text) idle = setTimeout(flush, 150)
      }
    } catch { /* unplugged, or the port is open in another tab */ }
    try { reader.current?.releaseLock() } catch { /* already released */ }
    await p.close().catch(() => {})
    reader.current = null
    port.current = null
    setOn(false)
  }

  useEffect(() => {
    if (!serial) return
    const first = () => serial.getPorts().then((ports: any[]) => { if (ports[0]) open(ports[0]) })
    first()
    serial.addEventListener("connect", first)
    return () => { serial.removeEventListener("connect", first); reader.current?.cancel().catch(() => {}) }
  }, [])

  const connect = () => serial.requestPort().then(open).catch(() => {}) // the cashier closed the chooser
  return { supported: !!serial, on, connect }
}

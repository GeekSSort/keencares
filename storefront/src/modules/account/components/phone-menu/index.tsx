"use client"

import { signout } from "@lib/data/customer"
import { ListGroup, ListRow } from "@modules/mobile/list"
import { applyTheme } from "@modules/layout/components/theme/theme-toggle"
import { useParams } from "next/navigation"
import { useEffect, useState, useTransition } from "react"

type Mode = "light" | "dark"
const KEY = "kc-theme"

const readSaved = (): Mode | null => {
  try {
    const v = localStorage.getItem(KEY)
    return v === "dark" || v === "light" ? v : null
  } catch {
    return null
  }
}
const deviceMode = (): Mode => (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")

/** iOS switch (51 x 31). */
export function Switch({ on, label, onChange }: { on: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors duration-200 ${on ? "bg-blk-green" : "bg-blk-ink/15"}`}
    >
      <span
        className={`absolute left-[2px] top-[2px] h-[27px] w-[27px] rounded-full bg-[#fff] shadow-[0_2px_6px_rgba(0,0,0,0.2)] transition-transform duration-200 [transition-timing-function:cubic-bezier(0.32,0.72,0,1)] ${on ? "translate-x-[20px]" : ""}`}
      />
    </button>
  )
}

/** Dark mode switch + "Use device setting" — same storage and <html> class as the desktop ThemeToggle. */
export function ThemeRows() {
  const [dark, setDark] = useState(false)
  const [device, setDevice] = useState(true)

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"))
    setDevice(readSaved() === null)
    const mq = window.matchMedia("(prefers-color-scheme: dark)")
    const onChange = () => {
      if (readSaved()) return
      const next = deviceMode()
      applyTheme(next)
      setDark(next === "dark")
    }
    mq.addEventListener("change", onChange)
    return () => mq.removeEventListener("change", onChange)
  }, [])

  const setMode = (on: boolean) => {
    const next: Mode = on ? "dark" : "light"
    applyTheme(next)
    try { localStorage.setItem(KEY, next) } catch {}
    setDark(on)
    setDevice(false)
  }
  const followDevice = (on: boolean) => {
    if (on) {
      try { localStorage.removeItem(KEY) } catch {}
      const next = deviceMode()
      applyTheme(next)
      setDark(next === "dark")
    } else {
      try { localStorage.setItem(KEY, dark ? "dark" : "light") } catch {}
    }
    setDevice(on)
  }

  return (
    <ListGroup title="Appearance" footer={device ? "Follows your phone's light or dark setting." : undefined}>
      <ListRow title="Dark mode" icon="moon" tint="bg-blk-violet text-white" trailing={<Switch on={dark} label="Dark mode" onChange={setMode} />} />
      <ListRow title="Use device setting" icon="mobile" tint="bg-blk-ink/10 text-blk-ink" trailing={<Switch on={device} label="Use device setting" onChange={followDevice} />} />
    </ListGroup>
  )
}

/** Help + Legal groups, shared by the signed-in and signed-out Account tab. */
export function HelpGroups() {
  return (
    <>
      <ListGroup title="Help">
        <ListRow title="Contact us" icon="chat" tint="bg-blk-sky text-blk-ink" href="/contact" />
        <ListRow title="FAQ" icon="help" tint="bg-blk-sun text-blk-ink" href="/faq" />
        <ListRow title="Delivery" icon="truck" tint="bg-blk-tangerine text-white" href="/delivery" />
        <ListRow title="Return & refund" icon="return" tint="bg-blk-rose text-blk-ink" href="/returns" />
      </ListGroup>
      <ListGroup title="Legal">
        <ListRow title="Terms & conditions" icon="file" tint="bg-blk-ink/10 text-blk-ink" href="/terms" />
        <ListRow title="Privacy policy" icon="lock" tint="bg-blk-ink/10 text-blk-ink" href="/privacy" />
      </ListGroup>
    </>
  )
}

export function SignOutRow() {
  const { countryCode } = useParams() as { countryCode: string }
  const [pending, start] = useTransition()
  return (
    <ListGroup>
      <ListRow
        title={pending ? "Signing out…" : "Sign out"}
        icon="logout"
        tint="bg-red-600 text-[#fff]"
        danger
        chevron={false}
        onClick={() => { if (!pending) start(() => signout(countryCode)) }}
      />
    </ListGroup>
  )
}

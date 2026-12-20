import { useEffect, useState } from "react"
import { readSale } from "../../backend/src/admin/routes/counter/types"
import { useT } from "../../backend/src/admin/lib/lang"

type Update = { phase: "idle" | "checking" | "downloading" | "ready" | "error" | "latest"; version: string | null; percent: number; error: string | null }
export type DesktopState = { online: boolean; update: Update | null; refusal: { code: string; message: string } | null; user: { email: string; name: string; role: string } | null; version: string; mode: string }

type Bridge = {
  state: () => Promise<DesktopState | null>
  onState: (fn: (s: DesktopState) => void) => () => void
  restartToUpdate: () => Promise<void>
  backOffice: (page?: string) => Promise<void>
  settings: () => Promise<void>
}
const bridge = (): Bridge | null => ((window as any).kcDesktop?.inApp ? (window as any).kcDesktop : null)

/**
 * The app's own strip above the till (only inside the desktop app): who this computer is signed in as, Back office
 * and Settings, and the news that matters: the owner switched this computer off, no internet, a new version is
 * ready. "Restart now" waits while a sale is open (the bag has something in it), so an update never interrupts one.
 */
export function DesktopBar() {
  const t = useT()
  const [s, setS] = useState<DesktopState | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    const b = bridge()
    if (!b) return
    b.state().then((x) => x && setS(x))
    return b.onState(setS)
  }, [])
  const b = bridge()
  if (!b || !s) return null

  const saleOpen = () => !!readSale()?.lines.length
  const ready = s.update?.phase === "ready"
  const note = s.refusal
    ? { tone: "bg-ui-tag-red-bg text-ui-tag-red-text", text: s.refusal.message }
    : !s.online
      ? { tone: "bg-ui-tag-orange-bg text-ui-tag-orange-text", text: t("No internet. The till cannot reach the shop: open the offline till (Ctrl+3) to keep selling.", "ইন্টারনেট নেই। দোকানের সার্ভারে পৌঁছানো যাচ্ছে না: বিক্রি চালাতে অফলাইন টিল খুলুন (Ctrl+3)।") }
      : ready
        ? { tone: "bg-ui-tag-green-bg text-ui-tag-green-text", text: t(`Version ${s.update?.version} is ready.`, `নতুন সংস্করণ ${s.update?.version} তৈরি।`) }
        : null

  return (
    <div className="kc-desktop-bar flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1 border-b border-ui-border-base bg-ui-bg-base px-3 py-1 text-xs text-ui-fg-subtle">
      <span className="font-medium text-ui-fg-base">KeenCares</span>
      {s.user && <span>{s.user.name || s.user.email}{s.user.role === "cashier" ? "" : t(" (owner)", " (মালিক)")}</span>}
      {note && (
        <span role="status" className={`rounded-full px-2 py-0.5 font-medium ${note.tone}`}>
          {note.text}
          {ready && !s.refusal && s.online && (
            <button type="button" disabled={busy} className="ml-2 underline"
              onClick={() => {
                if (saleOpen()) return alert(t("Finish or hold this sale first, then restart.", "আগে এই বিক্রি শেষ করুন বা হোল্ড করুন, তারপর রিস্টার্ট করুন।"))
                setBusy(true)
                b.restartToUpdate()
              }}>
              {t("Restart now", "এখন রিস্টার্ট")}
            </button>
          )}
        </span>
      )}
      <span className="ml-auto flex items-center gap-3">
        <button type="button" className="hover:text-ui-fg-base" onClick={() => b.backOffice()}>{t("Back office", "ব্যাক অফিস")} <kbd className="opacity-60">Ctrl+2</kbd></button>
        <button type="button" className="hover:text-ui-fg-base" onClick={() => b.settings()}>{t("Settings", "সেটিংস")}</button>
        <span className="opacity-60">v{s.version}</span>
      </span>
    </div>
  )
}

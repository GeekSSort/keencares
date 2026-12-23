import { useEffect, useRef, useState } from "react"
import { readSale } from "../../backend/src/admin/routes/counter/types"
import { useT } from "../../backend/src/admin/lib/lang"

type Update = { phase: "idle" | "checking" | "downloading" | "ready" | "error" | "latest"; version: string | null; percent: number; error: string | null }
export type DesktopState = {
  online: boolean; update: Update | null; refusal: { code: string; message: string } | null
  user: { email: string; name: string; role: string; color?: string } | null; version: string; mode: string
  mac?: boolean; pinsOn?: boolean; computer?: string; server?: string
}

type Bridge = {
  state: () => Promise<DesktopState | null>
  onState: (fn: (s: DesktopState) => void) => () => void
  checkUpdate: () => Promise<void>
  restartToUpdate: () => Promise<void>
  backOffice: (page?: string) => Promise<void>
  settings: () => Promise<void>
  lock?: () => Promise<void>
  offlineTill?: () => Promise<{ ok?: boolean; error?: string }>
}
const bridge = (): Bridge | null => ((window as any).kcDesktop?.inApp ? (window as any).kcDesktop : null)

// plain outline icons (24 x 24), drawn here so the till's own bundle needs no icon set
const GRID = "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"
const LOCK = "M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3"
const Icon = ({ d }: { d: string }) => (
  <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"><path d={d} /></svg>
)
const btn = "flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium"

const initials = (name: string) => (name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("") || "?").toUpperCase()

/**
 * The app's own strip above the till (only inside the desktop app): who is signed in, with an account menu (Lock /
 * switch person, Back office, Settings, updates), and the news that matters: the owner switched this computer off,
 * no internet, a new version is ready. "Restart now" waits while a sale is open (the bag has something in it), so an
 * update never interrupts one.
 */
export function DesktopBar() {
  const t = useT()
  const [s, setS] = useState<DesktopState | null>(null)
  const [busy, setBusy] = useState(false)
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const b = bridge()
    if (!b) return
    b.state().then((x) => x && setS(x))
    return b.onState(setS)
  }, [])
  // the menu closes on a click outside it and on Esc (Esc inside it does not reach the till's own Esc)
  useEffect(() => {
    if (!open) return
    const out = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false) }
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false) } }
    document.addEventListener("mousedown", out)
    document.addEventListener("keydown", esc, true)
    return () => { document.removeEventListener("mousedown", out); document.removeEventListener("keydown", esc, true) }
  }, [open])
  const b = bridge()
  if (!b || !s) return null

  const k = s.mac ? "⌘" : "Ctrl+"
  const saleOpen = () => !!readSale()?.lines.length
  const ready = s.update?.phase === "ready"
  const note = s.refusal
    ? { tone: "bg-ui-tag-red-bg text-ui-tag-red-text", text: s.refusal.message }
    : !s.online
      ? { tone: "bg-ui-tag-orange-bg text-ui-tag-orange-text", text: t("No internet. The till cannot reach the shop. Keep selling on the offline till:", "ইন্টারনেট নেই। দোকানের সার্ভারে পৌঁছানো যাচ্ছে না। অফলাইন টিলে বিক্রি চালান:") }
      : ready
        ? { tone: "bg-ui-tag-green-bg text-ui-tag-green-text", text: t(`Version ${s.update?.version} is ready.`, `নতুন সংস্করণ ${s.update?.version} তৈরি।`) }
        : null
  const name = s.user?.name || s.user?.email || t("This computer", "এই কম্পিউটার")
  // the person's own colour (backend/src/lib/staff-color.ts), the same as on the lock screen
  const face = s.user?.color || "#E0FA58"
  const role = s.user?.role === "cashier" ? t("Cashier", "ক্যাশিয়ার") : t("Owner", "মালিক")
  const updateWord = s.update?.phase === "checking" ? t("Checking…", "দেখা হচ্ছে…")
    : s.update?.phase === "downloading" ? t(`Downloading ${Math.round(s.update.percent || 0)}%`, `ডাউনলোড ${Math.round(s.update.percent || 0)}%`)
    : s.update?.phase === "latest" ? t("This is the newest version", "এটিই সর্বশেষ সংস্করণ")
    : s.update?.phase === "error" ? t("Could not check", "দেখা যায়নি")
    : ""
  const item = "flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm text-ui-fg-base hover:bg-ui-bg-base-hover focus-visible:bg-ui-bg-base-hover focus-visible:outline-none"
  const keyHint = "ml-auto text-xs text-ui-fg-muted"

  return (
    <div className="kc-desktop-bar flex min-h-12 flex-wrap items-center gap-x-3 gap-y-1 border-b border-ui-border-base bg-ui-bg-base px-3 py-1 text-xs text-ui-fg-subtle">
      <span className="font-medium text-ui-fg-base">KeenCares</span>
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
      {!s.online && !s.refusal && b.offlineTill && (
        <button type="button" className={btn + " bg-[#E07B00] text-white hover:bg-[#c96e00]"} data-testid="desktop-offline-till"
          onClick={async () => {
            if (saleOpen() && !confirm(t("The sale on screen has to be scanned again in the offline till. Open it?", "স্ক্রিনের বিক্রিটি অফলাইন টিলে আবার স্ক্যান করতে হবে। খুলবেন?"))) return
            const r = await b.offlineTill?.()
            if (r?.error) alert(r.error)
          }}>
          {t("Open the offline till", "অফলাইন টিল খুলুন")}<kbd className="opacity-70">{k}3</kbd>
        </button>
      )}
      <span className="ml-auto flex items-center gap-2">
        <button type="button" className={btn + " border border-ui-border-base bg-ui-bg-base text-ui-fg-base shadow-xs hover:bg-ui-bg-base-hover"}
          onClick={() => b.backOffice()} title={t("Open the back office", "ব্যাক অফিস খুলুন")} data-testid="desktop-back-office">
          <Icon d={GRID} />{t("Back office", "ব্যাক অফিস")}<kbd className="opacity-50">{k}2</kbd>
        </button>
        {b.lock && (
          <button type="button" className={btn + " bg-[#0E281A] text-white hover:bg-[#1c3d2b]"} onClick={() => b.lock?.()} data-testid="desktop-lock"
            title={s.pinsOn ? t("Lock the till: the next person signs in with their PIN", "টিল লক করুন: পরের জন নিজের পিন দিয়ে ঢুকবেন") : t("Log out of this computer", "এই কম্পিউটার থেকে লগ আউট")}>
            <Icon d={LOCK} />{s.pinsOn ? t("Lock", "লক") : t("Log out", "লগ আউট")}<kbd className="opacity-60">{k}L</kbd>
          </button>
        )}
        <div ref={box} className="relative">
          <button type="button" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}
            className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 hover:bg-ui-bg-base-hover" data-testid="desktop-account">
            <span style={{ backgroundColor: face }} className="grid size-7 place-items-center rounded-full text-[11px] font-bold text-[#0E281A]">{initials(name)}</span>
            <span className="max-w-[160px] truncate font-medium text-ui-fg-base">{name}</span>
            <span aria-hidden className="opacity-60">▾</span>
          </button>
          {open && (
            <div role="menu" className="absolute right-0 top-full z-50 mt-1 w-72 rounded-xl border border-ui-border-base bg-ui-bg-base p-1.5 shadow-elevation-flyout">
              <div className="flex items-center gap-3 px-3 pb-3 pt-2">
                <span style={{ backgroundColor: face }} className="grid size-10 shrink-0 place-items-center rounded-full text-sm font-bold text-[#0E281A]">{initials(name)}</span>
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-ui-fg-base">{name}</div>
                  <div className="truncate text-xs text-ui-fg-subtle">{role}{s.user?.email && s.user.name ? ` · ${s.user.email}` : ""}</div>
                </div>
              </div>
              <div className="mb-1 rounded-lg bg-ui-bg-subtle px-3 py-2 text-xs text-ui-fg-subtle">
                <div className="flex justify-between gap-2"><span>{t("Computer", "কম্পিউটার")}</span><span className="truncate font-medium text-ui-fg-base">{s.computer || "—"}</span></div>
                <div className="flex justify-between gap-2"><span>{t("Shop", "দোকান")}</span><span className="truncate">{s.server || "—"}</span></div>
                <div className="flex justify-between gap-2"><span>{t("Internet", "ইন্টারনেট")}</span><span className={s.online ? "text-ui-tag-green-text" : "text-ui-tag-orange-text"}>{s.online ? t("Connected", "যুক্ত") : t("Offline", "নেই")}</span></div>
              </div>
              {s.pinsOn ? (
                <button role="menuitem" type="button" className={item} onClick={() => { setOpen(false); b.lock?.() }}>
                  {t("Lock / switch person", "লক / অন্য ব্যক্তি")}<span className={keyHint}>{k}L</span>
                </button>
              ) : (
                <button role="menuitem" type="button" className={item} onClick={() => { setOpen(false); b.backOffice("/app/shop-settings?s=staff") }}>
                  <span>{t("Set up staff PINs", "স্টাফ পিন সেট করুন")}<span className="block text-xs text-ui-fg-subtle">{t("Each person unlocks the till with their own PIN", "প্রত্যেকে নিজের পিন দিয়ে টিল খুলবেন")}</span></span>
                </button>
              )}
              <button role="menuitem" type="button" className={item} onClick={() => { setOpen(false); b.backOffice() }}>
                {t("Back office", "ব্যাক অফিস")}<span className={keyHint}>{k}2</span>
              </button>
              <button role="menuitem" type="button" className={item} onClick={() => { setOpen(false); b.settings() }}>
                {t("Settings", "সেটিংস")}<span className={keyHint}>{k},</span>
              </button>
              <div className="my-1 border-t border-ui-border-base" />
              <button role="menuitem" type="button" className={item} onClick={() => b.checkUpdate()}>
                <span>{t("Check for updates", "আপডেট দেখুন")}{updateWord && <span className="block text-xs text-ui-fg-subtle">{updateWord}</span>}</span>
                <span className={keyHint}>v{s.version}</span>
              </button>
            </div>
          )}
        </div>
      </span>
    </div>
  )
}

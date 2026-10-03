"use client"

import { login, updateCustomer } from "@lib/data/customer"
import { phoneLogin, phoneRegister, phoneReset, requestOtp, verifyOtp } from "@lib/data/otp"
import { normalizeBdPhone } from "@lib/util/bd-districts"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import { HelpGroups, ThemeRows } from "@modules/account/components/phone-menu"
import { useRouter } from "next/navigation"
import { useActionState, useEffect, useRef, useState, useTransition } from "react"

export enum LOGIN_VIEW {
  SIGN_IN = "sign-in",
  REGISTER = "register",
}

type View = "signin" | "register" | "otp" | "forgot" | "email"

// phones: 50px iOS fields with 16px text (no zoom on focus); desktop keeps the chunky 56px fields
const input =
  "h-[50px] w-full rounded-xl border-2 border-blk-ink bg-white px-4 text-[16px] outline-none small:h-14 small:rounded-2xl small:text-[16px] transition-shadow focus:shadow-[0_0_0_4px_rgba(0,135,63,0.25)]"
const primary =
  "flex h-[50px] w-full items-center justify-center gap-2 rounded-[14px] border-2 border-blk-green bg-blk-green text-[16px] font-semibold text-white active:opacity-80 small:h-14 small:rounded-full small:border-blk-ink small:font-black small:active:opacity-100 shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-all hover:-translate-y-0.5 hover:bg-blk-ink active:translate-y-0.5 active:shadow-none disabled:opacity-60"
const linkBtn = "font-bold text-blk-leaf underline underline-offset-4 hover:text-blk-ink"
const Spinner = () => <span className="h-5 w-5 animate-spin rounded-full border-[3px] border-white/40 border-t-white" />

const TITLES: Record<View, [string, string]> = {
  signin: ["Welcome back", "Sign in with your mobile number and password."],
  register: ["Join KeenCares", "Create your account with your mobile number."],
  otp: ["Sign in with a code", "We'll text a 6-digit code to your number."],
  forgot: ["Reset password", "We'll text you a code to set a new password."],
  email: ["Email sign in", "For accounts created with an email address."],
}

/** Sign in / create account. Mobile number is the account; password or SMS code to get in. */
const LoginTemplate = () => {
  const [view, setView] = useState<View>("signin")
  const [phone, setPhone] = useState("") // shared between views
  return (
    <div className="grid pb-8 small:min-h-[calc(100dvh-200px)] small:grid-cols-[1.05fr_1fr] small:pb-0" data-testid="login-page">
      <ArtPanel />
      <div className="flex items-start justify-center px-4 pt-1 small:items-center small:px-12 small:py-10">
        <div className="w-full max-w-[440px]">
          {/* phones: iOS large title first, then the segmented control */}
          <div className="mb-5 text-center small:hidden">
            <h1 className="text-[36px] font-extrabold leading-[1.1] tracking-[-0.02em]">{TITLES[view][0]}</h1>
            <p className="mt-1 text-[16px] text-blk-ink/70">{TITLES[view][1]}</p>
          </div>
          {(view === "signin" || view === "register") && (
            <div className="mb-6 grid grid-cols-2 rounded-[10px] bg-blk-ink/[0.07] p-0.5 small:mb-7 small:rounded-full small:border-2 small:border-blk-ink small:bg-blk-paper small:p-1" role="tablist">
              {(["signin", "register"] as const).map((v) => (
                <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
                  className={`h-8 rounded-[8px] text-[14px] font-semibold transition-all duration-300 small:h-11 small:rounded-full small:text-[16px] small:font-black ${view === v ? "bg-white text-blk-ink shadow-[0_1px_4px_rgba(0,0,0,0.12)] small:bg-blk-ink small:text-white small:shadow" : "text-blk-ink/70 hover:text-blk-ink"}`}
                  data-testid={v === "signin" ? "tab-signin" : "tab-register"}>
                  {v === "signin" ? "Sign in" : "Create account"}
                </button>
              ))}
            </div>
          )}
          <h1 className="kc-shout hidden text-[48px] leading-[0.9] small:block small:text-[64px]">{TITLES[view][0]}</h1>
          <p className="mt-2 hidden text-[16px] text-blk-ink/70 small:block">{TITLES[view][1]}</p>

          <div key={view} className="motion-safe:animate-kc-fade-up small:mt-7">
            {view === "signin" && <PasswordLogin phone={phone} setPhone={setPhone} go={setView} />}
            {view === "register" && <Register phone={phone} setPhone={setPhone} go={setView} />}
            {view === "otp" && <OtpLogin phone={phone} setPhone={setPhone} />}
            {view === "forgot" && <Forgot phone={phone} setPhone={setPhone} />}
            {view === "email" && <EmailLogin />}
          </div>

          {view !== "signin" && view !== "register" && (
            <button onClick={() => setView("signin")} className="mt-6 text-[16px] font-semibold text-blk-leaf small:font-bold small:text-inherit small:underline small:underline-offset-4">← Back to sign in</button>
          )}
          <p className="mt-6 text-center text-[14px] text-blk-ink/70 small:mt-8">
            By continuing you agree to our <LocalizedClientLink href="/terms" className="underline">terms</LocalizedClientLink> and{" "}
            <LocalizedClientLink href="/privacy" className="underline">privacy policy</LocalizedClientLink>.
          </p>
        </div>
      </div>
      {/* phones: the Account tab stays useful before signing in */}
      <div className="mt-8 grid gap-7 px-4 small:hidden">
        <ThemeRows />
        <HelpGroups />
      </div>
    </div>
  )
}

function ArtPanel() {
  return (
    <div className="relative hidden overflow-hidden border-r-2 border-blk-ink bg-blk-green p-12 text-white small:flex small:flex-col small:justify-center">
      <span className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-blk-lime" aria-hidden />
      <span className="absolute -bottom-10 -left-10 h-40 w-40 rounded-full bg-white/20" aria-hidden />
      <span className="absolute bottom-10 right-16 h-24 w-24 rotate-12 rounded-3xl bg-white/20" aria-hidden />
      <div className="relative">
        <h2 className="kc-shout text-[96px] leading-[0.85]">Your health,<br />one tap away.</h2>
        <ul className="mt-8 grid gap-3 text-[16px] font-semibold">
          {["Track every order live", "Re-order your supplements in a tap", "Save addresses for faster checkout", "Members-only offers by SMS"].map((t, i) => (
            <li key={t} className="flex items-center gap-3 motion-safe:animate-kc-fade-up" style={{ animationDelay: `${200 + i * 90}ms` }}>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blk-lime text-[14px] text-blk-ink"><Icon name="check" size={16} /></span>{t}
            </li>
          ))}
        </ul>
      </div>
      <p className="relative mt-12 text-[14px] text-white">100% original products - Cash on delivery all over Bangladesh</p>
    </div>
  )
}

function PhoneField({ phone, setPhone, autoFocus = false }: { phone: string; setPhone: (v: string) => void; autoFocus?: boolean }) {
  return (
    <label className="grid gap-1.5 text-[14px] font-bold">
      Mobile number
      <div className="flex">
        <span className="flex h-[50px] items-center whitespace-nowrap rounded-l-xl border-2 border-r-0 border-blk-ink bg-blk-paper px-3 text-[16px] font-semibold small:h-14 small:rounded-l-2xl small:font-bold">🇧🇩 +88</span>
        <input autoFocus={autoFocus} inputMode="tel" autoComplete="tel-national" placeholder="01XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} className={`${input} rounded-l-none`} data-testid="phone-input" />
      </div>
    </label>
  )
}

function PasswordField({ name = "password", label = "Password", autoComplete = "current-password", value, onChange }: { name?: string; label?: string; autoComplete?: string; value: string; onChange: (v: string) => void }) {
  const [show, setShow] = useState(false)
  return (
    <label className="grid gap-1.5 text-[14px] font-bold">
      {label}
      <div className="relative">
        <input name={name} type={show ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} className={`${input} pr-20`} data-testid="password-input" />
        <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full px-2 py-1 text-[14px] font-bold text-blk-ink/70 hover:bg-blk-paper">
          {show ? "Hide" : "Show"}
        </button>
      </div>
    </label>
  )
}

const ErrorLine = ({ error }: { error: string | null }) =>
  error ? <p role="alert" className="text-[14px] font-semibold text-red-700 motion-safe:animate-kc-wiggle" data-testid="login-error-message">{error}</p> : null

function PasswordLogin({ phone, setPhone, go }: { phone: string; setPhone: (v: string) => void; go: (v: View) => void }) {
  const router = useRouter()
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  return (
    <form
      className="grid gap-4"
      data-testid="login-page-form"
      onSubmit={(e) => {
        e.preventDefault()
        const p = normalizeBdPhone(phone)
        if (!p) return setError("Enter your 11-digit mobile number")
        start(async () => {
          const r = await phoneLogin(p, password)
          if (!r.ok) return setError(r.error)
          navigator.vibrate?.(15)
          router.refresh()
        })
      }}
    >
      <PhoneField phone={phone} setPhone={(v) => { setPhone(v); setError(null) }} autoFocus />
      <PasswordField value={password} onChange={(v) => { setPassword(v); setError(null) }} />
      <div className="-mt-1 text-right"><button type="button" onClick={() => go("forgot")} className="py-1 text-[16px] font-semibold text-blk-leaf small:py-0 small:text-[14px] small:font-bold small:text-inherit small:underline small:underline-offset-4">Forgot password?</button></div>
      <ErrorLine error={error} />
      <button disabled={pending || !password} className={primary} data-testid="sign-in-button">{pending ? <Spinner /> : "Sign in"}</button>
      <div className="flex items-center gap-3 text-[14px] font-bold text-blk-ink/70"><span className="h-0.5 flex-1 bg-blk-ink/10" />OR<span className="h-0.5 flex-1 bg-blk-ink/10" /></div>
      <button type="button" onClick={() => go("otp")} className="flex h-[50px] items-center justify-center rounded-[14px] border-2 border-blk-ink bg-white text-[16px] font-semibold text-blk-leaf transition-colors hover:bg-blk-lime active:bg-blk-paper small:h-12 small:rounded-full small:text-[16px] small:font-bold small:text-inherit"><Icon name="mobile" size={18} className="mr-2 shrink-0" />Sign in with an SMS code</button>
      <button type="button" onClick={() => go("email")} className="text-[14px] font-bold text-blk-ink/70 underline underline-offset-4">Signed up with email? Use email</button>
    </form>
  )
}

/** Six boxes; pasting / SMS autofill fills them all. */
function CodeBoxes({ onComplete, error, disabled }: { onComplete: (code: string) => void; error: string | null; disabled?: boolean }) {
  const [digits, setDigits] = useState<string[]>(Array(6).fill(""))
  const boxes = useRef<(HTMLInputElement | null)[]>([])
  useEffect(() => { boxes.current[0]?.focus() }, [])
  useEffect(() => {
    if (error) {
      setDigits(Array(6).fill(""))
      boxes.current[0]?.focus()
    }
  }, [error])
  const set = (i: number, v: string) => {
    const clean = v.replace(/\D/g, "")
    let next = [...digits]
    if (clean.length > 1) {
      const all = clean.slice(0, 6).split("")
      next = Array(6).fill("").map((_, j) => all[j] || "")
      boxes.current[Math.min(all.length, 5)]?.focus()
    } else {
      next[i] = clean
      if (clean && i < 5) boxes.current[i + 1]?.focus()
    }
    setDigits(next)
    if (next.every(Boolean)) onComplete(next.join(""))
  }
  return (
    <div className="flex justify-between gap-2" role="group" aria-label="6-digit code">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => { boxes.current[i] = el }}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={i === 0 ? 6 : 1}
          aria-label={`Digit ${i + 1}`}
          onChange={(e) => set(i, e.target.value)}
          onKeyDown={(e) => { if (e.key === "Backspace" && !digits[i] && i > 0) boxes.current[i - 1]?.focus() }}
          className={`h-14 w-full min-w-0 rounded-xl border-2 small:h-16 small:rounded-2xl text-center text-[28px] font-black outline-none transition-all focus:-translate-y-1 focus:shadow-[0_4px_0_rgb(var(--kc-shadow))] ${d ? "border-blk-ink bg-blk-lime" : "border-blk-ink/40 bg-white"} ${error ? "border-red-600" : ""}`}
          data-testid={`otp-${i}`}
        />
      ))}
    </div>
  )
}

/** Sends a code with a resend countdown; renders the boxes once sent. */
function useCode() {
  const [sent, setSent] = useState(false)
  const [wait, setWait] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  useEffect(() => {
    if (!wait) return
    const t = setTimeout(() => setWait((w) => w - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])
  const send = (phone: string) => {
    const p = normalizeBdPhone(phone)
    if (!p) return setError("Enter your 11-digit mobile number")
    setError(null)
    start(async () => {
      const r = await requestOtp(p)
      if (!r.ok) return setError(r.error)
      setSent(true)
      setWait(r.retry_in || 60)
    })
  }
  return { sent, setSent, wait, error, setError, pending, start, send }
}

function Resend({ wait, onClick, pending }: { wait: number; onClick: () => void; pending: boolean }) {
  return (
    <button type="button" disabled={wait > 0 || pending} onClick={onClick} className="text-left text-[14px] font-bold underline underline-offset-4 disabled:no-underline disabled:opacity-50">
      {wait > 0 ? `Resend code in 0:${String(wait).padStart(2, "0")}` : "Resend code"}
    </button>
  )
}

function Register({ phone, setPhone, go }: { phone: string; setPhone: (v: string) => void; go: (v: View) => void }) {
  const router = useRouter()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const c = useCode()

  const create = (code: string) =>
    c.start(async () => {
      const r = await phoneRegister({ phone: normalizeBdPhone(phone)!, code, password, name, email: email || undefined })
      if (!r.ok) {
        c.setError(r.error)
        if (r.error?.includes("already exists")) c.setSent(false)
        return
      }
      navigator.vibrate?.(15)
      router.refresh()
    })

  if (c.sent) {
    return (
      <div className="grid gap-5">
        <div>
          <p className="text-[16px]">Enter the code we sent to <b>{normalizeBdPhone(phone)}</b></p>
          <button onClick={() => c.setSent(false)} className="text-[14px] font-bold text-blk-leaf underline underline-offset-4">Edit details</button>
        </div>
        <CodeBoxes onComplete={create} error={c.error} disabled={c.pending} />
        <ErrorLine error={c.error} />
        {c.pending && <p className="flex items-center gap-2 text-[14px] font-bold text-blk-leaf">Creating your account…</p>}
        <Resend wait={c.wait} pending={c.pending} onClick={() => c.send(phone)} />
      </div>
    )
  }
  return (
    <form
      className="grid gap-4"
      data-testid="register-page"
      onSubmit={(e) => {
        e.preventDefault()
        if (name.trim().length < 2) return c.setError("Enter your name")
        if (password.length < 6) return c.setError("Password must be at least 6 characters")
        c.send(phone)
      }}
    >
      <label className="grid gap-1.5 text-[14px] font-bold">Full name<input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={input} data-testid="first-name-input" /></label>
      <PhoneField phone={phone} setPhone={setPhone} />
      <label className="grid gap-1.5 text-[14px] font-bold">Email <span className="-mt-1 text-[12px] font-normal text-blk-ink/70">Optional - for invoices and receipts</span><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} data-testid="email-input" /></label>
      <PasswordField label="Create a password" autoComplete="new-password" value={password} onChange={setPassword} />
      <p className="-mt-2 text-[12px] text-blk-ink/70">At least 6 characters.</p>
      <ErrorLine error={c.error} />
      <button disabled={c.pending} className={primary} data-testid="register-button">{c.pending ? <Spinner /> : "Continue - verify my number"}</button>
      <p className="text-center text-[14px]">Already have an account? <button type="button" onClick={() => go("signin")} className={linkBtn}>Sign in</button></p>
    </form>
  )
}

function OtpLogin({ phone, setPhone }: { phone: string; setPhone: (v: string) => void }) {
  const router = useRouter()
  const c = useCode()
  const verify = (code: string) =>
    c.start(async () => {
      const r = await verifyOtp(normalizeBdPhone(phone)!, code)
      if (!r.ok) return c.setError(r.error)
      navigator.vibrate?.(15)
      router.refresh() // a first-time customer gets <NameStep> from the account layout
    })
  return !c.sent ? (
    <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); c.send(phone) }}>
      <PhoneField phone={phone} setPhone={setPhone} autoFocus />
      <ErrorLine error={c.error} />
      <button disabled={c.pending} className={primary} data-testid="send-code-button">{c.pending ? <Spinner /> : "Send me a code"}</button>
    </form>
  ) : (
    <div className="grid gap-5">
      <p className="text-[16px]">Enter the code we sent to <b>{normalizeBdPhone(phone)}</b> · <button onClick={() => c.setSent(false)} className={linkBtn}>Change</button></p>
      <CodeBoxes onComplete={verify} error={c.error} disabled={c.pending} />
      <ErrorLine error={c.error} />
      <Resend wait={c.wait} pending={c.pending} onClick={() => c.send(phone)} />
    </div>
  )
}

/**
 * "What should we call you?" for a signed-in customer with no name (first sign-in with an SMS code).
 * Lives in the account layout, not in OtpLogin: signing in swaps @login for @dashboard, which unmounted the step.
 */
export function NameStep({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const [name, setName] = useState("")
  const [skipped, setSkipped] = useState(false) // ponytail: asked again after a full reload; persist the skip if that nags
  if (skipped) return <>{children}</>
  return (
    <form className="grid max-w-[440px] gap-4 motion-safe:animate-kc-fade-up" onSubmit={(e) => { e.preventDefault(); start(async () => { const [f, ...l] = name.trim().split(/\s+/); await updateCustomer({ first_name: f, last_name: l.join(" ") }).catch(() => null); router.refresh() }) }}>
      <Icon name="sparkle" size={40} className="text-blk-leaf motion-safe:animate-kc-pop" />
      <p className="text-[20px] font-black">Welcome! What should we call you?</p>
      <input autoFocus autoComplete="name" aria-label="Your name" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} className={input} />
      <button disabled={pending || name.trim().length < 2} className={primary}>{pending ? <Spinner /> : "Continue"}</button>
      <button type="button" onClick={() => setSkipped(true)} className="text-[14px] font-bold text-blk-ink/70 underline underline-offset-4">Skip for now</button>
    </form>
  )
}

function Forgot({ phone, setPhone }: { phone: string; setPhone: (v: string) => void }) {
  const router = useRouter()
  const c = useCode()
  const [code, setCode] = useState("")
  const [password, setPassword] = useState("")
  if (!c.sent) {
    return (
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); c.send(phone) }}>
        <PhoneField phone={phone} setPhone={setPhone} autoFocus />
        <ErrorLine error={c.error} />
        <button disabled={c.pending} className={primary}>{c.pending ? <Spinner /> : "Send me a code"}</button>
      </form>
    )
  }
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (password.length < 6) return c.setError("Password must be at least 6 characters")
        c.start(async () => {
          const r = await phoneReset({ phone: normalizeBdPhone(phone)!, code, password })
          if (!r.ok) return c.setError(r.error)
          router.refresh()
        })
      }}
    >
      <p className="text-[16px]">Code sent to <b>{normalizeBdPhone(phone)}</b></p>
      <CodeBoxes onComplete={setCode} error={null} />
      <PasswordField label="New password" autoComplete="new-password" value={password} onChange={setPassword} />
      <ErrorLine error={c.error} />
      <button disabled={c.pending || code.length !== 6} className={primary}>{c.pending ? <Spinner /> : "Save & sign in"}</button>
      <Resend wait={c.wait} pending={c.pending} onClick={() => c.send(phone)} />
    </form>
  )
}

function EmailLogin() {
  const [msg, action, pending] = useActionState(login, null)
  const clean = typeof msg === "string" ? msg.replace(/^Error:\s*/, "") : null
  return (
    <form action={action} className="grid gap-4" data-testid="login-page-form">
      <input name="email" type="email" required placeholder="Email" autoComplete="email" className={input} data-testid="email-input" />
      <input name="password" type="password" required placeholder="Password" autoComplete="current-password" className={input} data-testid="password-input" />
      <ErrorLine error={clean} />
      <button disabled={pending} className={primary} data-testid="sign-in-button">{pending ? <Spinner /> : "Sign in"}</button>
    </form>
  )
}

export default LoginTemplate

"use client"

import { login, signup, updateCustomer } from "@lib/data/customer"
import { phoneLogin, phoneRegister, phoneReset, requestOtp, verifyOtp } from "@lib/data/otp"
import { normalizeBdPhone } from "@lib/util/bd-districts"
import { SITE } from "@lib/site"
import { T } from "@lib/i18n"
import { useT } from "@lib/i18n/client"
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

/**
 * Sign in with an email and a password by default. The mobile-number sign-in (a number confirmed by an SMS code) needs an SMS provider,
 * so it is switched off until NEXT_PUBLIC_PHONE_LOGIN=1; its code below is kept, not deleted. The shop is built with that setting
 * in the server's .env (it is read when the storefront is built).
 */
const PHONE_LOGIN = process.env.NEXT_PUBLIC_PHONE_LOGIN === "1"

// phones: 50px iOS fields with 16px text (no zoom on focus); desktop keeps the chunky 56px fields
const input =
  "h-[50px] w-full rounded-xl border-2 border-blk-ink bg-white px-4 text-[16px] outline-none small:h-14 small:rounded-2xl small:text-[16px] transition-shadow focus:shadow-[0_0_0_4px_rgba(0,135,63,0.25)]"
const primary =
  "flex h-[50px] w-full items-center justify-center gap-2 rounded-[14px] border-2 border-blk-green bg-blk-green text-[16px] font-semibold text-white active:opacity-80 small:h-14 small:rounded-full small:border-blk-ink small:font-black small:active:opacity-100 shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-all hover:-translate-y-0.5 hover:bg-blk-ink active:translate-y-0.5 active:shadow-none disabled:opacity-60"
const linkBtn = "font-bold text-blk-leaf underline underline-offset-4 hover:text-blk-ink"
const Spinner = () => <span className="h-5 w-5 animate-spin rounded-full border-[3px] border-white/40 border-t-white" />

const titles = (t: T): Record<View, [string, string]> => {
  const phone: Record<View, [string, string]> = {
    signin: [t("Welcome back", "আবার স্বাগতম"), t("Sign in with your mobile number and password.", "মোবাইল নম্বর ও পাসওয়ার্ড দিয়ে লগইন করুন।")],
    register: [t("Join KeenCares", "KeenCares-এ যোগ দিন"), t("Create your account with your mobile number.", "মোবাইল নম্বর দিয়ে অ্যাকাউন্ট খুলুন।")],
    otp: [t("Sign in with a code", "কোড দিয়ে লগইন"), t("We'll text a 6-digit code to your number.", "আপনার নম্বরে 6 সংখ্যার একটি কোড SMS করা হবে।")],
    forgot: [t("Reset password", "নতুন পাসওয়ার্ড দিন"), t("We'll text you a code to set a new password.", "নতুন পাসওয়ার্ড দিতে আপনার নম্বরে একটি কোড পাঠানো হবে।")],
    email: [t("Email sign in", "ইমেইল দিয়ে লগইন"), t("For accounts created with an email address.", "যাঁরা ইমেইল দিয়ে অ্যাকাউন্ট খুলেছেন তাঁদের জন্য।")],
  }
  // by email (the default): only these two pages say something different
  return PHONE_LOGIN ? phone : { ...phone, signin: [t("Welcome back", "আবার স্বাগতম"), t("Sign in with your email and password.", "ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।")], register: [t("Join KeenCares", "KeenCares-এ যোগ দিন"), t("Create your account with your email.", "ইমেইল দিয়ে অ্যাকাউন্ট খুলুন।")] }
}

/** Sign in / create account. Mobile number is the account; password or SMS code to get in. */
const LoginTemplate = () => {
  const t = useT()
  const TITLES = titles(t)
  const [view, setView] = useState<View>("signin")
  const [phone, setPhone] = useState("") // shared between views
  return (
    <div className="grid pb-8 small:min-h-[calc(100dvh-200px)] small:grid-cols-[1.05fr_1fr] small:pb-0" data-testid="login-page">
      <ArtPanel />
      <div className="flex items-start justify-center px-4 pt-1 small:items-center small:px-12 small:py-10">
        <div className="w-full max-w-[440px]">
          {/* phones: iOS large title first, then the segmented control */}
          <div className="mb-5 text-center small:hidden">
            <h1 className="kc-shout text-[48px] leading-[0.95]">{TITLES[view][0]}</h1>
            <p className="mt-1 text-[16px] text-blk-ink/70">{TITLES[view][1]}</p>
          </div>
          {(view === "signin" || view === "register") && (
            <div className="mb-6 grid grid-cols-2 rounded-[10px] bg-blk-ink/[0.07] p-0.5 small:mb-7 small:rounded-full small:border-2 small:border-blk-ink small:bg-blk-paper small:p-1" role="tablist">
              {(["signin", "register"] as const).map((v) => (
                <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}
                  className={`h-11 rounded-[8px] text-[14px] font-semibold transition-all duration-300 small:rounded-full small:text-[16px] small:font-black ${view === v ? "bg-white text-blk-ink shadow-[0_1px_4px_rgba(0,0,0,0.12)] small:bg-blk-ink small:text-white small:shadow" : "text-blk-ink/70 hover:text-blk-ink"}`}
                  data-testid={v === "signin" ? "tab-signin" : "tab-register"}>
                  {v === "signin" ? t("Sign in", "লগইন") : t("Create account", "অ্যাকাউন্ট খুলুন")}
                </button>
              ))}
            </div>
          )}
          <h1 className="kc-shout hidden text-[48px] leading-[0.9] small:block small:text-[64px]">{TITLES[view][0]}</h1>
          <p className="mt-2 hidden text-[16px] text-blk-ink/70 small:block">{TITLES[view][1]}</p>

          <div key={view} className="motion-safe:animate-kc-fade-up small:mt-7">
            {view === "signin" && (PHONE_LOGIN ? <PasswordLogin phone={phone} setPhone={setPhone} go={setView} /> : <EmailSignIn />)}
            {view === "register" && (PHONE_LOGIN ? <Register phone={phone} setPhone={setPhone} go={setView} /> : <EmailRegister />)}
            {view === "otp" && <OtpLogin phone={phone} setPhone={setPhone} />}
            {view === "forgot" && <Forgot phone={phone} setPhone={setPhone} />}
            {view === "email" && <EmailLogin />}
          </div>

          {view !== "signin" && view !== "register" && (
            <button onClick={() => setView("signin")} className="mt-6 text-[16px] font-semibold text-blk-leaf small:font-bold small:text-inherit small:underline small:underline-offset-4">{t("← Back to sign in", "← লগইনে ফিরে যান")}</button>
          )}
          <p className="mt-6 text-center text-[14px] text-blk-ink/70 small:mt-8">
            {t("By continuing you agree to our ", "এগিয়ে গেলে আপনি আমাদের ")}<LocalizedClientLink href="/terms" className="underline">{t("terms", "শর্তাবলি")}</LocalizedClientLink>{t(" and ", " ও ")}
            <LocalizedClientLink href="/privacy" className="underline">{t("privacy policy", "প্রাইভেসি পলিসি")}</LocalizedClientLink>{t(".", " মেনে নিচ্ছেন।")}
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
  const t = useT()
  return (
    <div className="relative hidden overflow-hidden border-r-2 border-blk-ink bg-blk-green p-12 text-white small:flex small:flex-col small:justify-center">
      <span className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-blk-lime" aria-hidden />
      <span className="absolute -bottom-10 -left-10 h-40 w-40 rounded-full bg-white/20" aria-hidden />
      <span className="absolute bottom-10 right-16 h-24 w-24 rotate-12 rounded-3xl bg-white/20" aria-hidden />
      <div className="relative">
        <h2 className={`kc-shout ${t("text-[96px] leading-[0.85]", "text-[72px] leading-[1.05]")}`}>{t("Your health,", "আপনার সুস্থতা,")}<br />{t("one tap away.", "এক ক্লিকেই।")}</h2>
        <ul className="mt-8 grid gap-3 text-[16px] font-semibold">
          {[t("Track every order live", "প্রতিটি অর্ডার কোথায় আছে দেখুন"), t("Re-order your supplements in a tap", "এক ক্লিকে আগের পণ্য আবার অর্ডার করুন"), t("Save addresses for faster checkout", "ঠিকানা সেভ রাখুন, অর্ডার হবে দ্রুত"), t("Members-only offers by SMS", "SMS-এ শুধু সদস্যদের জন্য অফার")].map((line, i) => (
            <li key={line} className="flex items-center gap-3 motion-safe:animate-kc-fade-up" style={{ animationDelay: `${200 + i * 90}ms` }}>
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blk-lime text-[14px] text-blk-ink"><Icon name="check" size={16} /></span>{line}
            </li>
          ))}
        </ul>
      </div>
      <p className="relative mt-12 text-[14px] text-white">{t("100% original products - Cash on delivery all over Bangladesh", "100% অরিজিনাল পণ্য - সারা দেশে ক্যাশ অন ডেলিভারি")}</p>
    </div>
  )
}

function PhoneField({ phone, setPhone, autoFocus = false }: { phone: string; setPhone: (v: string) => void; autoFocus?: boolean }) {
  const t = useT()
  return (
    <label className="grid gap-1.5 text-[14px] font-bold">
      {t("Mobile number", "মোবাইল নম্বর")}
      <div className="flex">
        <span className="flex h-[50px] items-center whitespace-nowrap rounded-l-xl border-2 border-r-0 border-blk-ink bg-blk-paper px-3 text-[16px] font-semibold small:h-14 small:rounded-l-2xl small:font-bold">🇧🇩 +88</span>
        <input autoFocus={autoFocus} inputMode="tel" autoComplete="tel-national" placeholder="01XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} className={`${input} rounded-l-none`} data-testid="phone-input" />
      </div>
    </label>
  )
}

function PasswordField({ name = "password", label, autoComplete = "current-password", value, onChange }: { name?: string; label?: string; autoComplete?: string; value: string; onChange: (v: string) => void }) {
  const [show, setShow] = useState(false)
  const t = useT()
  return (
    <label className="grid gap-1.5 text-[14px] font-bold">
      {label ?? t("Password", "পাসওয়ার্ড")}
      <div className="relative">
        <input name={name} type={show ? "text" : "password"} autoComplete={autoComplete} value={value} onChange={(e) => onChange(e.target.value)} className={`${input} pr-20`} data-testid="password-input" />
        <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full px-2 py-1 text-[14px] font-bold text-blk-ink/70 hover:bg-blk-paper">
          {show ? t("Hide", "লুকান") : t("Show", "দেখুন")}
        </button>
      </div>
    </label>
  )
}

const ErrorLine = ({ error }: { error: string | null }) =>
  error ? <p role="alert" className="text-[14px] font-semibold text-red-700 motion-safe:animate-kc-wiggle" data-testid="login-error-message">{error}</p> : null

function PasswordLogin({ phone, setPhone, go }: { phone: string; setPhone: (v: string) => void; go: (v: View) => void }) {
  const router = useRouter()
  const t = useT()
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
        if (!p) return setError(t("Enter your 11-digit mobile number", "11 সংখ্যার মোবাইল নম্বর দিন"))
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
      <div className="-mt-1 text-right"><button type="button" onClick={() => go("forgot")} className="py-1 text-[16px] font-semibold text-blk-leaf small:py-0 small:text-[14px] small:font-bold small:text-inherit small:underline small:underline-offset-4">{t("Forgot password?", "পাসওয়ার্ড ভুলে গেছেন?")}</button></div>
      <ErrorLine error={error} />
      <button disabled={pending || !password} className={primary} data-testid="sign-in-button">{pending ? <Spinner /> : t("Sign in", "লগইন")}</button>
      <div className="flex items-center gap-3 text-[14px] font-bold text-blk-ink/70"><span className="h-0.5 flex-1 bg-blk-ink/10" />{t("OR", "অথবা")}<span className="h-0.5 flex-1 bg-blk-ink/10" /></div>
      <button type="button" onClick={() => go("otp")} className="flex h-[50px] items-center justify-center rounded-[14px] border-2 border-blk-ink bg-white text-[16px] font-semibold text-blk-leaf transition-colors hover:bg-blk-lime active:bg-blk-paper small:h-12 small:rounded-full small:text-[16px] small:font-bold small:text-inherit"><Icon name="mobile" size={18} className="mr-2 shrink-0" />{t("Sign in with an SMS code", "SMS কোড দিয়ে লগইন")}</button>
      <button type="button" onClick={() => go("email")} className="text-[14px] font-bold text-blk-ink/70 underline underline-offset-4">{t("Signed up with email? Use email", "ইমেইল দিয়ে খুলেছিলেন? ইমেইলে লগইন")}</button>
    </form>
  )
}

/** Six boxes; pasting / SMS autofill fills them all. */
function CodeBoxes({ onComplete, error, disabled }: { onComplete: (code: string) => void; error: string | null; disabled?: boolean }) {
  const t = useT()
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
    <div className="flex justify-between gap-2" role="group" aria-label={t("6-digit code", "6 সংখ্যার কোড")}>
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => { boxes.current[i] = el }}
          value={d}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={i === 0 ? 6 : 1}
          aria-label={t(`Digit ${i + 1}`, `${i + 1} নম্বর সংখ্যা`)}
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
  const t = useT()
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
    if (!p) return setError(t("Enter your 11-digit mobile number", "11 সংখ্যার মোবাইল নম্বর দিন"))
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
  const t = useT()
  return (
    <button type="button" disabled={wait > 0 || pending} onClick={onClick} className="text-left text-[14px] font-bold underline underline-offset-4 disabled:no-underline disabled:opacity-50">
      {wait > 0 ? t(`Resend code in 0:${String(wait).padStart(2, "0")}`, `0:${String(wait).padStart(2, "0")} পর আবার কোড পাঠান`) : t("Resend code", "আবার কোড পাঠান")}
    </button>
  )
}

function Register({ phone, setPhone, go }: { phone: string; setPhone: (v: string) => void; go: (v: View) => void }) {
  const router = useRouter()
  const t = useT()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const c = useCode()

  const create = (code: string) =>
    c.start(async () => {
      const r = await phoneRegister({ phone: normalizeBdPhone(phone)!, code, password, name, email: email || undefined })
      if (!r.ok) {
        c.setError(r.error)
        if (r.code === "exists") c.setSent(false)
        return
      }
      navigator.vibrate?.(15)
      router.refresh()
    })

  if (c.sent) {
    return (
      <div className="grid gap-5">
        <div>
          <p className="text-[16px]">{t("Enter the code we sent to ", "")}<b>{normalizeBdPhone(phone)}</b>{t("", " নম্বরে পাঠানো কোডটি দিন")}</p>
          <button onClick={() => c.setSent(false)} className="text-[14px] font-bold text-blk-leaf underline underline-offset-4">{t("Edit details", "তথ্য পরিবর্তন করুন")}</button>
        </div>
        <CodeBoxes onComplete={create} error={c.error} disabled={c.pending} />
        <ErrorLine error={c.error} />
        {c.pending && <p className="flex items-center gap-2 text-[14px] font-bold text-blk-leaf">{t("Creating your account…", "অ্যাকাউন্ট খোলা হচ্ছে…")}</p>}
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
        if (name.trim().length < 2) return c.setError(t("Enter your name", "আপনার নাম লিখুন"))
        if (password.length < 6) return c.setError(t("Password must be at least 6 characters", "পাসওয়ার্ড কমপক্ষে 6 অক্ষরের হতে হবে"))
        c.send(phone)
      }}
    >
      <label className="grid gap-1.5 text-[14px] font-bold">{t("Full name", "পুরো নাম")}<input autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={input} data-testid="first-name-input" /></label>
      <PhoneField phone={phone} setPhone={setPhone} />
      <label className="grid gap-1.5 text-[14px] font-bold">{t("Email", "ইমেইল")} <span className="-mt-1 text-[12px] font-normal text-blk-ink/70">{t("Optional - for invoices and receipts", "না দিলেও চলবে - ইনভয়েস ও রসিদের জন্য")}</span><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} data-testid="email-input" /></label>
      <PasswordField label={t("Create a password", "পাসওয়ার্ড দিন")} autoComplete="new-password" value={password} onChange={setPassword} />
      <p className="-mt-2 text-[12px] text-blk-ink/70">{t("At least 6 characters.", "কমপক্ষে 6 অক্ষর।")}</p>
      <ErrorLine error={c.error} />
      <button disabled={c.pending} className={primary} data-testid="register-button">{c.pending ? <Spinner /> : t("Continue - verify my number", "এগিয়ে যান - নম্বর যাচাই করুন")}</button>
      <p className="text-center text-[14px]">{t("Already have an account?", "আগেই অ্যাকাউন্ট আছে?")} <button type="button" onClick={() => go("signin")} className={linkBtn}>{t("Sign in", "লগইন")}</button></p>
    </form>
  )
}

function OtpLogin({ phone, setPhone }: { phone: string; setPhone: (v: string) => void }) {
  const router = useRouter()
  const t = useT()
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
      <button disabled={c.pending} className={primary} data-testid="send-code-button">{c.pending ? <Spinner /> : t("Send me a code", "কোড পাঠান")}</button>
    </form>
  ) : (
    <div className="grid gap-5">
      <p className="text-[16px]">{t("Enter the code we sent to ", "")}<b>{normalizeBdPhone(phone)}</b>{t("", " নম্বরে পাঠানো কোডটি দিন")} · <button onClick={() => c.setSent(false)} className={linkBtn}>{t("Change", "বদলান")}</button></p>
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
  const t = useT()
  const [pending, start] = useTransition()
  const [name, setName] = useState("")
  const [skipped, setSkipped] = useState(false) // ponytail: asked again after a full reload; persist the skip if that nags
  if (skipped) return <>{children}</>
  return (
    <form className="grid max-w-[440px] gap-4 motion-safe:animate-kc-fade-up" onSubmit={(e) => { e.preventDefault(); start(async () => { const [f, ...l] = name.trim().split(/\s+/); await updateCustomer({ first_name: f, last_name: l.join(" ") }).catch(() => null); router.refresh() }) }}>
      <Icon name="sparkle" size={40} className="text-blk-leaf motion-safe:animate-kc-pop" />
      <p className="text-[20px] font-black">{t("Welcome! What should we call you?", "স্বাগতম! আপনার নাম কী?")}</p>
      <input autoFocus autoComplete="name" aria-label={t("Your name", "আপনার নাম")} placeholder={t("Your name", "আপনার নাম")} value={name} onChange={(e) => setName(e.target.value)} className={input} />
      <button disabled={pending || name.trim().length < 2} className={primary}>{pending ? <Spinner /> : t("Continue", "এগিয়ে যান")}</button>
      <button type="button" onClick={() => setSkipped(true)} className="text-[14px] font-bold text-blk-ink/70 underline underline-offset-4">{t("Skip for now", "এখন নয়")}</button>
    </form>
  )
}

function Forgot({ phone, setPhone }: { phone: string; setPhone: (v: string) => void }) {
  const router = useRouter()
  const t = useT()
  const c = useCode()
  const [code, setCode] = useState("")
  const [password, setPassword] = useState("")
  if (!c.sent) {
    return (
      <form className="grid gap-4" onSubmit={(e) => { e.preventDefault(); c.send(phone) }}>
        <PhoneField phone={phone} setPhone={setPhone} autoFocus />
        <ErrorLine error={c.error} />
        <button disabled={c.pending} className={primary}>{c.pending ? <Spinner /> : t("Send me a code", "কোড পাঠান")}</button>
      </form>
    )
  }
  return (
    <form
      className="grid gap-5"
      onSubmit={(e) => {
        e.preventDefault()
        if (password.length < 6) return c.setError(t("Password must be at least 6 characters", "পাসওয়ার্ড কমপক্ষে 6 অক্ষরের হতে হবে"))
        c.start(async () => {
          const r = await phoneReset({ phone: normalizeBdPhone(phone)!, code, password })
          if (!r.ok) return c.setError(r.error)
          router.refresh()
        })
      }}
    >
      <p className="text-[16px]">{t("Code sent to ", "")}<b>{normalizeBdPhone(phone)}</b>{t("", " নম্বরে কোড পাঠানো হয়েছে")}</p>
      <CodeBoxes onComplete={setCode} error={null} />
      <PasswordField label={t("New password", "নতুন পাসওয়ার্ড")} autoComplete="new-password" value={password} onChange={setPassword} />
      <ErrorLine error={c.error} />
      <button disabled={c.pending || code.length !== 6} className={primary}>{c.pending ? <Spinner /> : t("Save & sign in", "সেভ করে লগইন করুন")}</button>
      <Resend wait={c.wait} pending={c.pending} onClick={() => c.send(phone)} />
    </form>
  )
}

/** "Identity with email already exists" and the like come from Medusa in English; these are the ones a shopper can meet. */
const emailError = (msg: unknown, t: ReturnType<typeof useT>): string | null => {
  if (typeof msg !== "string") return null
  const m = msg.replace(/^Error:\s*/, "")
  if (/already exists/i.test(m)) return t("An account with this email already exists. Please sign in.", "এই ইমেইলে আগেই অ্যাকাউন্ট আছে। লগইন করুন।")
  if (/invalid email or password/i.test(m)) return t("Wrong email or password", "ইমেইল বা পাসওয়ার্ড ভুল")
  return m
}

function EmailLogin() {
  const t = useT()
  const router = useRouter()
  const [msg, action, pending] = useActionState(login, null)
  const clean = emailError(msg, t)
  // controlled, because React empties a form's boxes after every submit, a wrong password included
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  useEffect(() => { if (msg === undefined) router.refresh() }, [msg, router]) // signed in: show the account
  return (
    <form action={action} className="grid gap-4" data-testid="login-page-form">
      <input name="email" type="email" required placeholder={t("Email", "ইমেইল")} autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} data-testid="email-input" />
      <input name="password" type="password" required placeholder={t("Password", "পাসওয়ার্ড")} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={input} data-testid="password-input" />
      <ErrorLine error={clean} />
      <button disabled={pending} className={primary} data-testid="sign-in-button">{pending ? <Spinner /> : t("Sign in", "লগইন")}</button>
    </form>
  )
}

/** Email sign in with a way back for a forgotten password (there is no SMS or e-mail reset yet, so people ask the shop). */
function EmailSignIn() {
  const t = useT()
  return (
    <div className="grid gap-4">
      <EmailLogin />
      <p className="text-center text-[14px] text-blk-ink/70">
        {t("Forgot your password? Call or WhatsApp us on ", "পাসওয়ার্ড ভুলে গেছেন? কল বা হোয়াটসঅ্যাপ করুন ")}
        <a href={`tel:${SITE.phone}`} className="font-bold text-blk-leaf underline underline-offset-4">{SITE.phoneDisplay}</a>
      </p>
    </div>
  )
}

function EmailRegister() {
  const t = useT()
  const router = useRouter()
  const [msg, action, pending] = useActionState(signup, null)
  const [error, setError] = useState<string | null>(null)
  const [password, setPassword] = useState("")
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [phone, setPhone] = useState("")
  useEffect(() => { if (msg && typeof msg === "object") router.refresh() }, [msg, router]) // account made and signed in
  const shown = error ?? emailError(msg, t)
  return (
    <form
      action={action}
      className="grid gap-4"
      data-testid="register-page"
      onSubmit={(e) => {
        if (password.length < 6) { e.preventDefault(); setError(t("Password must be at least 6 characters", "পাসওয়ার্ড কমপক্ষে 6 অক্ষরের হতে হবে")); return }
        setError(null)
      }}
    >
      <label className="grid gap-1.5 text-[14px] font-bold">{t("Full name", "পুরো নাম")}<input name="name" required minLength={2} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className={input} data-testid="first-name-input" /></label>
      <label className="grid gap-1.5 text-[14px] font-bold">{t("Email", "ইমেইল")}<input name="email" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={input} data-testid="email-input" /></label>
      <label className="grid gap-1.5 text-[14px] font-bold">{t("Mobile number", "মোবাইল নম্বর")} <span className="-mt-1 text-[12px] font-normal text-blk-ink/70">{t("Optional - for delivery calls", "ঐচ্ছিক - ডেলিভারির কলের জন্য")}</span><input name="phone" inputMode="tel" autoComplete="tel-national" placeholder="01XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} className={input} data-testid="phone-input" /></label>
      <PasswordField label={t("Create a password", "পাসওয়ার্ড দিন")} autoComplete="new-password" value={password} onChange={(v) => { setPassword(v); setError(null) }} />
      <p className="-mt-2 text-[12px] text-blk-ink/70">{t("At least 6 characters.", "কমপক্ষে 6 অক্ষর।")}</p>
      <ErrorLine error={shown} />
      <button disabled={pending} className={primary} data-testid="register-button">{pending ? <Spinner /> : t("Create account", "অ্যাকাউন্ট খুলুন")}</button>
    </form>
  )
}

export default LoginTemplate

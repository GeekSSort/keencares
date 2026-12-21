import type { ReactNode } from "react"
import { MODE, PAY, STATUS, STAFF_INK, type ModeKey, type PayKey, type StatusKey, dot, staffColor, tint } from "../lib/colors"
import { LOGOS_OF, PAY_LOGO, PAY_MARK, type PayMarkKey } from "../lib/pay-marks"

/** A status in words with its traffic-light dot (lib/colors.ts STATUS). The words carry the meaning, the dot the colour. */
export function StatusText({ status, children, className = "" }: { status: StatusKey; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`}>
      <span aria-hidden style={dot(STATUS[status], 8)} />
      <span>{children}</span>
    </span>
  )
}

/** The small picture of a way money moved (lib/pay-marks.ts), in its PAY colour: a banknote, the bKash bird, a card... */
export function PayIcon({ pay, size = 16, color, className = "" }: { pay: PayMarkKey; size?: number; color?: string; className?: string }) {
  const m = PAY_MARK[pay]
  return <svg aria-hidden viewBox={m.viewBox} width={size} height={size} className={`shrink-0 ${className}`} style={{ color: color || PAY[pay] }} dangerouslySetInnerHTML={{ __html: m.body }} />
}

/**
 * The real logo of a way of paying, on a small white tile (bKash's own logo; Visa and Mastercard for a card), or the
 * icon for a way that has none (cash, credit). The tile stays white in dark mode: the logos are made for white.
 */
export function PayLogo({ pay, height = 20, className = "" }: { pay: PayMarkKey; height?: number; className?: string }) {
  const logos = LOGOS_OF[pay]
  if (!logos) return <PayIcon pay={pay} size={Math.round(height * 1.2)} className={className} />
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-md bg-[#fff] px-1.5 py-1 ${className}`}>
      {logos.map((k) => {
        const [, , w, h] = PAY_LOGO[k].viewBox.split(" ").map(Number)
        return <svg key={k} role="img" aria-label={k === "bkash" ? "bKash" : k === "visa" ? "Visa" : "Mastercard"} viewBox={PAY_LOGO[k].viewBox} height={height} width={Math.round((height * w) / h)} dangerouslySetInnerHTML={{ __html: PAY_LOGO[k].body }} />
      })}
    </span>
  )
}

/** A way money moved, as a small chip: its picture in its colour, a tint, its name in normal text. */
export function PayChip({ pay, children, className = "" }: { pay: PayKey; children: ReactNode; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 ${className}`} style={{ backgroundColor: tint(PAY[pay], 12), borderColor: tint(PAY[pay], 40) }}>
      <PayIcon pay={pay} size={14} />
      {children}
    </span>
  )
}

/** A person's round avatar in their own colour (the same on the lock screen and the till's strip). */
export function StaffAvatar({ email, name, size = 28, className = "" }: { email?: string | null; name: string; size?: number; className?: string }) {
  const initials = (name.trim().split(/\s+/).map((w) => w[0]).slice(0, 2).join("") || "?").toUpperCase()
  return (
    <span aria-hidden className={`grid shrink-0 place-items-center rounded-full font-bold ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4), backgroundColor: staffColor(email || name), color: STAFF_INK }}>{initials}</span>
  )
}

/**
 * The band across the top of the till that says what it is doing: selling (green), taking payment (the colour of the way
 * chosen), a return (red), a sale taken back from hold (blue). A cashier sees the mode from across the counter.
 */
export function ModeBand({ mode, color, label }: { mode: ModeKey; color?: string; label: string }) {
  const c = color || MODE[mode].color
  return (
    <div className="kc-mode-band flex items-center gap-2" data-mode={mode} role="status" aria-label={label}>
      <span className="h-1.5 flex-1 rounded-full transition-colors duration-300" style={{ backgroundColor: c }} />
      <span className="txt-compact-xsmall-plus inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-white transition-colors duration-300" style={{ backgroundColor: c }}>{label}</span>
      <span className="h-1.5 w-6 rounded-full transition-colors duration-300" style={{ backgroundColor: c }} />
    </div>
  )
}

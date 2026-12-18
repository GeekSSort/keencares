import { Text } from "@medusajs/ui"
import type { ReactNode } from "react"

/**
 * The admin's colourful building blocks: a hero banner, tinted stat cards, callouts, a step list and section titles.
 * Colours are Medusa's tag tokens (green, blue, orange, red, purple, grey), so every one of them follows light and dark mode.
 * Words stay on the page; these only decide how they are dressed. A page uses a Hero instead of PageHead when it wants the banner
 * (the title keeps `kc-page-title`, which the phone app bar hides because it shows the name itself).
 */
export type Tone = "green" | "blue" | "orange" | "red" | "purple" | "grey"
export const TONE: Record<Tone, { box: string; icon: string; chip: string }> = {
  green: { box: "bg-ui-tag-green-bg border-ui-tag-green-border", icon: "text-ui-tag-green-icon", chip: "bg-ui-tag-green-bg text-ui-tag-green-text border-ui-tag-green-border" },
  blue: { box: "bg-ui-tag-blue-bg border-ui-tag-blue-border", icon: "text-ui-tag-blue-icon", chip: "bg-ui-tag-blue-bg text-ui-tag-blue-text border-ui-tag-blue-border" },
  orange: { box: "bg-ui-tag-orange-bg border-ui-tag-orange-border", icon: "text-ui-tag-orange-icon", chip: "bg-ui-tag-orange-bg text-ui-tag-orange-text border-ui-tag-orange-border" },
  red: { box: "bg-ui-tag-red-bg border-ui-tag-red-border", icon: "text-ui-tag-red-icon", chip: "bg-ui-tag-red-bg text-ui-tag-red-text border-ui-tag-red-border" },
  purple: { box: "bg-ui-tag-purple-bg border-ui-tag-purple-border", icon: "text-ui-tag-purple-icon", chip: "bg-ui-tag-purple-bg text-ui-tag-purple-text border-ui-tag-purple-border" },
  grey: { box: "bg-ui-bg-subtle border-ui-border-base", icon: "text-ui-fg-muted", chip: "bg-ui-bg-subtle text-ui-fg-subtle border-ui-border-base" },
}

/** A round white chip holding an icon in the tone's colour. */
export const IconChip = ({ tone, children, size = 36 }: { tone: Tone; children: ReactNode; size?: number }) => (
  <span aria-hidden style={{ width: size, height: size }} className={`flex shrink-0 items-center justify-center rounded-full bg-ui-bg-base shadow-elevation-card-rest ${TONE[tone].icon}`}>{children}</span>
)

/**
 * The page's banner: brand green with a lime glow, an icon, the title, one readable paragraph and the page's actions.
 * On a phone it is not a banner: the app bar names the screen, so only the actions stay, in one slim row (keencares.css, "a phone is not a
 * small computer"). Mark the page's main action `data-kc-fab` to float it in thumb reach, `data-kc-dup` to drop one the screen repeats.
 */
export function Hero({ title, hint, icon, children }: { title: string; hint?: ReactNode; icon: ReactNode; children?: ReactNode }) {
  return (
    <div className={`kc-head kc-hero ${children ? "" : "kc-hero-bare"} relative m-4 overflow-hidden rounded-3xl px-5 py-5 text-white md:m-6 md:px-7 md:py-6`} style={{ background: "linear-gradient(120deg, #006e33 0%, #00873F 55%, #2fa04f 100%)" }}>
      <span aria-hidden className="pointer-events-none absolute -right-10 -top-16 h-52 w-52 rounded-full" style={{ background: "radial-gradient(circle, rgba(189,235,59,.55), rgba(189,235,59,0) 70%)" }} />
      <span aria-hidden className="pointer-events-none absolute -bottom-20 left-1/3 h-48 w-48 rounded-full" style={{ background: "radial-gradient(circle, rgba(255,255,255,.16), rgba(255,255,255,0) 70%)" }} />
      <div className="relative flex flex-wrap items-center justify-between gap-4">
        <div className="kc-hero-intro flex min-w-0 items-center gap-4">
          <span aria-hidden className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-[#10201A] max-md:hidden" style={{ background: "#BDEB3B" }}>{icon}</span>
          <div className="min-w-0">
            <h1 className="kc-page-title text-2xl font-semibold tracking-tight text-white">{title}</h1>
            {hint && <p className="mt-1 max-w-[62ch] text-pretty text-sm leading-relaxed text-white/85">{hint}</p>}
          </div>
        </div>
        {children && <div className="kc-hero-actions flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
      </div>
    </div>
  )
}

/** A tinted card with a big number: the page's headline figures. Pass `onClick` to make it a button (a tab). */
export function StatCard({ tone, icon, label, value, hint, active, onClick, valueClass = "", className = "" }: { className?: string; tone: Tone; icon: ReactNode; label: string; value: ReactNode; hint?: ReactNode; active?: boolean; onClick?: () => void; valueClass?: string }) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <Text size="xsmall" weight="plus" className="uppercase tracking-wide text-ui-fg-subtle">{label}</Text>
        <IconChip tone={tone} size={32}>{icon}</IconChip>
      </div>
      <span className={`mt-1 text-3xl font-semibold leading-none tracking-tight tabular-nums text-ui-fg-base ${valueClass}`}>{value}</span>
      {hint && <Text size="xsmall" className="mt-1 text-pretty text-ui-fg-subtle max-md:hidden">{hint}</Text>}
    </>
  )
  const cls = `kc-stat ${onClick ? "kc-stat-tab" : ""} ${className} flex min-w-0 flex-col gap-2 rounded-2xl border p-4 text-left transition-[box-shadow,transform] duration-200 ${TONE[tone].box} ${active ? "ring-2 ring-ui-border-interactive" : ""}`
  return onClick
    ? <button type="button" role="tab" aria-selected={!!active} onClick={onClick} className={`${cls} outline-hidden hover:-translate-y-0.5 hover:shadow-elevation-card-hover focus-visible:shadow-borders-focus active:translate-y-0`}>{body}</button>
    : <div className={cls}>{body}</div>
}

/** A note, tip or warning: a tinted box with an icon, an optional bold title and readable text. */
export function Callout({ tone, icon, title, children, className = "" }: { tone: Tone; icon: ReactNode; title?: ReactNode; children?: ReactNode; className?: string }) {
  return (
    <div className={`flex gap-3 rounded-2xl border p-4 ${TONE[tone].box} ${className}`}>
      <IconChip tone={tone} size={32}>{icon}</IconChip>
      <div className="min-w-0 flex-1 text-sm leading-relaxed text-ui-fg-subtle">
        {title && <Text size="small" weight="plus" className="mb-0.5 text-ui-fg-base">{title}</Text>}
        {children}
      </div>
    </div>
  )
}

/** Numbered steps joined by a line, each with a bold title and a sentence under it. */
export function Steps({ items }: { items: { title: ReactNode; body?: ReactNode }[] }) {
  return (
    <ol className="flex flex-col">
      {items.map((s, i) => (
        <li key={i} className="relative pb-4 pl-12 last:pb-0">
          {i < items.length - 1 && <span aria-hidden className="absolute bottom-0 left-4 top-9 w-0.5 rounded-full bg-ui-border-strong" />}
          <span aria-hidden className="absolute left-0 top-0 flex h-9 w-9 items-center justify-center rounded-full bg-ui-bg-interactive text-sm font-semibold text-ui-fg-on-color shadow-elevation-card-rest">{i + 1}</span>
          <Text size="small" weight="plus" className="pt-1.5 text-ui-fg-base">{s.title}</Text>
          {s.body && <div className="mt-0.5 text-pretty text-sm leading-relaxed text-ui-fg-subtle">{s.body}</div>}
        </li>
      ))}
    </ol>
  )
}

/** A section's heading: a coloured icon, the title, a line of help and room for a button on the right. */
export function SectionTitle({ tone, icon, title, hint, children }: { tone: Tone; icon: ReactNode; title: ReactNode; hint?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center gap-3 px-6 pb-3 pt-7">
      <IconChip tone={tone} size={32}>{icon}</IconChip>
      <div className="min-w-0 flex-1">
        <Text size="base" weight="plus" className="text-ui-fg-base">{title}</Text>
        {hint && <Text size="small" className="text-pretty text-ui-fg-subtle">{hint}</Text>}
      </div>
      {children}
    </div>
  )
}

const AVATAR: Tone[] = ["green", "blue", "purple", "orange", "red"]
/** The first letter on a coloured disc; the same name always gets the same colour. */
export const Avatar = ({ name, className = "" }: { name: string; className?: string }) => (
  <span aria-hidden className={`${className} flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-sm font-semibold ${TONE[AVATAR[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % AVATAR.length]].chip}`}>{name.trim().charAt(0).toUpperCase() || "?"}</span>
)

/** The grey header row of a table made of grid rows (computers only; phones get cards). `cols` is the grid-cols class the rows share. */
export const HeadStrip = ({ cols, children }: { cols: string; children: ReactNode }) => (
  <div className={`hidden gap-4 border-y bg-ui-bg-subtle px-6 py-3 text-xs font-medium uppercase tracking-wide text-ui-fg-muted md:grid ${cols}`}>{children}</div>
)

import { Button, Heading, Skeleton, Text } from "@medusajs/ui"
import { useEffect, useState } from "react"
import type { ReactNode } from "react"
import { T, useT } from "../lib/lang"

/** True on a phone (under 768px): for the few places a page behaves differently there, not only looks different. */
export function usePhone() {
  const q = "(max-width: 767px)"
  const [on, setOn] = useState(() => typeof window !== "undefined" && window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const f = () => setOn(m.matches)
    m.addEventListener("change", f)
    return () => m.removeEventListener("change", f)
  }, [])
  return on
}

/** Page title, one line of help (kept to a readable width) and the page's main action. */
export const PageHead = ({ title, hint, children }: { title: string; hint?: ReactNode; children?: ReactNode }) => (
  <div className="kc-head flex flex-wrap items-start justify-between gap-4 px-6 py-4">
    <div className="min-w-0">
      <Heading level="h1" className="kc-page-title">{title}</Heading>
      {hint && <Text size="small" className="mt-0.5 max-w-[65ch] text-pretty text-ui-fg-subtle">{hint}</Text>}
    </div>
    {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
  </div>
)

export type Pill<K extends string> = { key: K; label: string; count?: number; alert?: boolean }

/** Segmented filter used at the top of every list page. */
/** `scroll` keeps a long row on one line and lets it scroll sideways instead of wrapping onto a second row. */
export function Pills<K extends string>({ tabs, value, onChange, label, scroll }: { tabs: readonly Pill<NoInfer<K>>[]; value: K; onChange: (k: NoInfer<K>) => void; label: string; scroll?: boolean }) {
  return (
    <div role="tablist" aria-label={label} className={`inline-flex gap-1 rounded-lg bg-ui-bg-subtle p-1 ${scroll ? "whitespace-nowrap" : "flex-wrap"}`}>
      {tabs.map((t) => (
        <button key={t.key} type="button" role="tab" aria-selected={value === t.key} onClick={() => onChange(t.key)}
          className={`txt-compact-small-plus rounded-md px-3 py-1.5 outline-hidden transition-[background-color,color,transform] duration-200 focus-visible:shadow-borders-focus active:scale-[0.98] ${value === t.key ? "bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest" : "text-ui-fg-subtle hover:text-ui-fg-base"}`}>
          {t.label}
          {!!t.count && <span className={`ml-1.5 tabular-nums ${t.alert ? "text-ui-fg-error" : "text-ui-fg-muted"}`}>{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

/**
 * One filter as a drop-down, for the row under a page's title. The first choice ("" = everything) is the label
 * itself, so a row of these reads "Any category · Anyone · Any time" and a filter in use stands out in green.
 */
export function Pick({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: readonly { value: string; label: string }[] }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}
      className={`txt-compact-small h-8 max-w-[220px] cursor-pointer truncate rounded-md border bg-ui-bg-field px-2 outline-hidden transition-colors focus-visible:shadow-borders-focus ${value ? "border-ui-border-interactive text-ui-fg-interactive" : "border-ui-border-base text-ui-fg-subtle hover:bg-ui-bg-field-hover"}`}>
      <option value="">{label}</option>
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

/** "Clear filters", shown only while a filter is on. */
export const ClearFilters = ({ on, onClear }: { on: boolean; onClear: () => void }) => {
  const t = useT()
  return on ? <Button size="small" variant="transparent" onClick={onClear}>{t("Clear filters", "ফিল্টার সরান")}</Button> : null
}

export const Pager = ({ page, pageSize, count, onPage }: { page: number; pageSize: number; count: number; onPage: (p: number) => void }) => {
  const t = useT()
  const range = `${page * pageSize + 1}–${Math.min(count, (page + 1) * pageSize)}`
  return count > pageSize ? (
    <div className="flex items-center justify-between px-6 py-3">
      <Text size="small" className="tabular-nums text-ui-fg-subtle">{t(`${range} of ${count}`, `${count}টির মধ্যে ${range}`)}</Text>
      <div className="flex gap-2">
        <Button size="small" variant="secondary" disabled={!page} onClick={() => onPage(page - 1)}><T en="Previous" bn="আগের" /></Button>
        <Button size="small" variant="secondary" disabled={(page + 1) * pageSize >= count} onClick={() => onPage(page + 1)}><T en="Next" bn="পরের" /></Button>
      </div>
    </div>
  ) : null
}

export const Empty = ({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) => (
  <div className="flex flex-col items-start gap-1 px-6 py-12">
    <Text size="small" weight="plus">{title}</Text>
    {hint && <Text size="small" className="max-w-[55ch] text-pretty text-ui-fg-muted">{hint}</Text>}
    {children && <div className="mt-3">{children}</div>}
  </div>
)

/** Placeholder rows shaped like the list they stand in for. */
export const RowsSkeleton = ({ rows = 4 }: { rows?: number }) => {
  const t = useT()
  return (
  <div aria-busy="true" aria-label={t("Loading", "লোড হচ্ছে")}>
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="flex items-center gap-4 px-6 py-4">
        <Skeleton className="h-10 w-10 shrink-0 rounded-md" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-3.5 w-1/3" />
          <Skeleton className="h-3 w-2/3" />
        </div>
        <Skeleton className="h-7 w-20 shrink-0" />
      </div>
    ))}
  </div>
  )
}

/** `what` is the thing that did not load, already in the chosen language: what={t("products", "পণ্য")}. */
export const LoadError = ({ what, onRetry }: { what: string; onRetry: () => void }) => {
  const t = useT()
  return (
  <Empty title={t(`Could not load ${what}`, `${what} আনা যায়নি`)} hint={t("Check your connection, then try again.", "ইন্টারনেট ঠিক আছে কি না দেখে আবার চেষ্টা করুন।")}>
    <Button size="small" variant="secondary" onClick={onRetry}><T en="Try again" bn="আবার চেষ্টা করুন" /></Button>
  </Empty>
  )
}

/** The key that does the same as a button, shown on it for staff who work from the keyboard. */
export const Key = ({ children }: { children: string }) => (
  <kbd className="rounded border border-current px-1 font-sans text-[11px] max-md:hidden font-medium leading-4 opacity-70">{children}</kbd>
)

/**
 * Enter moves to the next box, like Tab, so a form can be filled from the keyboard without reaching for the mouse.
 * Put it on the element that wraps the boxes: onKeyDown={(e) => enterNext(e, save)}. On the last box, Enter calls `onLast`.
 */
export function enterNext(e: React.KeyboardEvent<HTMLElement>, onLast?: () => void) {
  if (e.key !== "Enter" || e.shiftKey || !(e.target instanceof HTMLInputElement) || ["file", "search", "checkbox"].includes(e.target.type)) return
  const boxes = [...e.currentTarget.querySelectorAll<HTMLInputElement>("input:not([type=file]):not([type=search]):not([disabled])")].filter((b) => b.offsetParent !== null)
  const next = boxes[boxes.indexOf(e.target) + 1]
  e.preventDefault()
  if (next) { next.focus(); next.select?.() } else onLast?.()
}

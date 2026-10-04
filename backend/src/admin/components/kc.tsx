import { Button, Heading, Skeleton, Text } from "@medusajs/ui"
import type { ReactNode } from "react"

/** Page title, one line of help (kept to a readable width) and the page's main action. */
export const PageHead = ({ title, hint, children }: { title: string; hint?: ReactNode; children?: ReactNode }) => (
  <div className="flex flex-wrap items-start justify-between gap-4 px-6 py-4">
    <div className="min-w-0">
      <Heading level="h1">{title}</Heading>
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
          className={`txt-compact-small-plus rounded-md px-3 py-1.5 outline-none transition-[background-color,color,transform] duration-200 focus-visible:shadow-borders-focus active:scale-[0.98] ${value === t.key ? "bg-ui-bg-base text-ui-fg-base shadow-elevation-card-rest" : "text-ui-fg-subtle hover:text-ui-fg-base"}`}>
          {t.label}
          {!!t.count && <span className={`ml-1.5 tabular-nums ${t.alert ? "text-ui-fg-error" : "text-ui-fg-muted"}`}>{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

export const Pager = ({ page, pageSize, count, onPage }: { page: number; pageSize: number; count: number; onPage: (p: number) => void }) =>
  count > pageSize ? (
    <div className="flex items-center justify-between px-6 py-3">
      <Text size="small" className="tabular-nums text-ui-fg-subtle">{page * pageSize + 1}–{Math.min(count, (page + 1) * pageSize)} of {count}</Text>
      <div className="flex gap-2">
        <Button size="small" variant="secondary" disabled={!page} onClick={() => onPage(page - 1)}>Previous</Button>
        <Button size="small" variant="secondary" disabled={(page + 1) * pageSize >= count} onClick={() => onPage(page + 1)}>Next</Button>
      </div>
    </div>
  ) : null

export const Empty = ({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) => (
  <div className="flex flex-col items-start gap-1 px-6 py-12">
    <Text size="small" weight="plus">{title}</Text>
    {hint && <Text size="small" className="max-w-[55ch] text-pretty text-ui-fg-muted">{hint}</Text>}
    {children && <div className="mt-3">{children}</div>}
  </div>
)

/** Placeholder rows shaped like the list they stand in for. */
export const RowsSkeleton = ({ rows = 4 }: { rows?: number }) => (
  <div aria-busy="true" aria-label="Loading">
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

export const LoadError = ({ what, onRetry }: { what: string; onRetry: () => void }) => (
  <Empty title={`Could not load ${what}`} hint="Check your connection, then try again.">
    <Button size="small" variant="secondary" onClick={onRetry}>Try again</Button>
  </Empty>
)

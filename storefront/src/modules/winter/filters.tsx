"use client"

import { useT } from "@lib/i18n/client"
import type { WinterFilter, WinterType } from "@lib/util/winter"
import { useState } from "react"
import PriceRange from "./range"

export type Counts = {
  types: { key: WinterType; en: string; bn: string; n: number }[]
  brands: { handle: string; title: string; n: number }[]
}

type Props = { draft: WinterFilter; set: (f: WinterFilter) => void; counts: Counts; ceiling: number }

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])
export const taka = (n: number) => `৳${n.toLocaleString("en-IN")}`

const Chevron = ({ open }: { open: boolean }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`transition-transform ${open ? "" : "rotate-180"}`}>
    <path d="m6 15 6-6 6 6" />
  </svg>
)

function Box({ on }: { on: boolean }) {
  return (
    <span aria-hidden className={`flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[3px] border ${on ? "border-[#0e3a66] bg-[#0e3a66] text-white" : "border-[#8a8a8a] bg-white"}`}>
      {on && (
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="m5 12 5 5 9-10" />
        </svg>
      )}
    </span>
  )
}

function Check({ on, onChange, children }: { on: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <label className="flex min-h-[30px] cursor-pointer items-center gap-3 text-[16px] leading-5 text-[#0b2545]">
      <input type="checkbox" checked={on} onChange={onChange} className="peer sr-only" />
      <span className="rounded-[3px] peer-focus-visible:ring-2 peer-focus-visible:ring-[#2b86cf]">
        <Box on={on} />
      </span>
      {children}
    </label>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true)
  return (
    <section className="border-t border-[#d6e7f2] py-5">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between text-[18px] font-bold leading-6 text-[#0b2545]">
        {title}
        <Chevron open={open} />
      </button>
      {open && <div className="mt-2.5">{children}</div>}
    </section>
  )
}

/** Computers: the "Filter Products" card (Figma "Filter products", 216 px wide in the frame). */
export function Sidebar({ draft, set, counts, ceiling, onApply, onClear }: Props & { onApply: () => void; onClear: () => void }) {
  const t = useT()
  const [q, setQ] = useState("")
  const brands = counts.brands.filter((b) => b.title.toLowerCase().includes(q.trim().toLowerCase()))
  const hi = draft.max ?? ceiling
  return (
    <aside aria-label={t("Filter products", "পণ্য ফিল্টার")} className="rounded-[20px] border border-[#bebebe] bg-white px-6 pb-6 pt-5">
      <div className="flex items-center justify-between pb-5">
        <h2 className="text-[24px] font-bold leading-8 text-[#0b2545]">{t("Filter Products", "ফিল্টার")}</h2>
        <button type="button" onClick={onClear} className="text-[16px] text-[#2b86cf] underline underline-offset-2 hover:text-[#0e3a66]">
          {t("Clear All", "সব মুছুন")}
        </button>
      </div>

      {counts.types.length > 0 && (
        <Group title={t("Product Type", "পণ্যের ধরন")}>
          {counts.types.map((x) => (
            <Check key={x.key} on={draft.types.includes(x.key)} onChange={() => set({ ...draft, types: toggle(draft.types, x.key) })}>
              {t(x.en, x.bn)} ({x.n})
            </Check>
          ))}
        </Group>
      )}

      {counts.brands.length > 0 && (
        <Group title={t("Brand", "ব্র্যান্ড")}>
          {counts.brands.length > 5 && (
            <label className="mb-2 flex h-[38px] items-center gap-2.5 rounded-lg border border-[#c5c5c5] px-3 focus-within:ring-2 focus-within:ring-[#9fdcff]">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden className="shrink-0 text-[#0b2545]">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5" />
              </svg>
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Search brand...", "ব্র্যান্ড খুঁজুন...")} aria-label={t("Search brand", "ব্র্যান্ড খুঁজুন")} className="w-full min-w-0 bg-transparent text-[16px] text-[#0b2545] outline-none placeholder:text-[#4a5a50]" />
            </label>
          )}
          <div className="max-h-[240px] overflow-y-auto">
            {brands.map((b) => (
              <Check key={b.handle} on={draft.brands.includes(b.handle)} onChange={() => set({ ...draft, brands: toggle(draft.brands, b.handle) })}>
                {b.title} ({b.n})
              </Check>
            ))}
          </div>
        </Group>
      )}

      <Group title={t("Price Range", "দামের সীমা")}>
        <div className="flex items-center gap-2">
          <PriceBox label={t("Lowest price", "সর্বনিম্ন দাম")} value={draft.min} onChange={(n) => set({ ...draft, min: Math.max(0, Math.min(n, hi)) })} />
          <span aria-hidden className="text-[#0b2545]">–</span>
          <PriceBox label={t("Highest price", "সর্বোচ্চ দাম")} value={hi} onChange={(n) => set({ ...draft, max: n >= ceiling ? null : Math.max(n, draft.min) })} />
        </div>
        <div className="mt-3">
          <PriceRange look="side" max={ceiling} value={[draft.min, hi]} onChange={([a, b]) => set({ ...draft, min: a, max: b >= ceiling ? null : b })} labels={[t("Lowest price", "সর্বনিম্ন দাম"), t("Highest price", "সর্বোচ্চ দাম")]} />
        </div>
      </Group>

      <Group title={t("Availability", "স্টক")}>
        <Check on={draft.inStock} onChange={() => set({ ...draft, inStock: !draft.inStock })}>
          {t("In Stock Only", "শুধু স্টকে আছে")}
        </Check>
      </Group>

      <button type="button" onClick={onApply} className="mt-1 h-[50px] w-full rounded-[13px] bg-[#9fdcff] text-[20px] font-bold text-[#0b2545] transition-colors hover:bg-[#7fcfff]">
        {t("Apply Filters", "ফিল্টার করুন")}
      </button>
    </aside>
  )
}

function PriceBox({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="flex h-[38px] min-w-0 flex-1 items-center gap-1 rounded-[7px] border border-[#c5c5c5] px-3 text-[16px] text-[#0b2545] focus-within:ring-2 focus-within:ring-[#9fdcff]">
      <span aria-hidden>৳</span>
      <input type="number" inputMode="numeric" min={0} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value) || 0)} className="w-full min-w-0 bg-transparent outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none" />
    </label>
  )
}

function Pill({ on, onClick, label, n }: { on: boolean; onClick: () => void; label: string; n: number }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-[14px] ${on ? "border-[1.5px] border-[#0b2545] bg-[#9fdcff] font-semibold" : "border border-[#d6e7f2] bg-white font-medium"} text-[#0b2545]`}
    >
      {on && (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m5 12 5 5 9-10" />
        </svg>
      )}
      {label}
      <span className="font-normal text-[#4d6680]">{n}</span>
    </button>
  )
}

/** Phones: what is inside the filter sheet (Figma "Filter sheet"). */
export function SheetBody({ draft, set, counts, ceiling }: Props) {
  const t = useT()
  const hi = draft.max ?? ceiling
  const title = "text-[16px] font-bold leading-6 text-[#0b2545]"
  return (
    <div className="space-y-5 pt-1">
      {counts.types.length > 0 && (
        <section>
          <h3 className={title}>{t("Product type", "পণ্যের ধরন")}</h3>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {counts.types.map((x) => (
              <Pill key={x.key} on={draft.types.includes(x.key)} onClick={() => set({ ...draft, types: toggle(draft.types, x.key) })} label={t(x.en, x.bn)} n={x.n} />
            ))}
          </div>
        </section>
      )}
      {counts.brands.length > 0 && (
        <section>
          <h3 className={title}>{t("Brand", "ব্র্যান্ড")}</h3>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {counts.brands.map((b) => (
              <Pill key={b.handle} on={draft.brands.includes(b.handle)} onClick={() => set({ ...draft, brands: toggle(draft.brands, b.handle) })} label={b.title} n={b.n} />
            ))}
          </div>
        </section>
      )}
      <section>
        <div className="flex items-center justify-between">
          <h3 className={title}>{t("Price", "দাম")}</h3>
          <span className="text-[14px] font-semibold text-[#0b2545]">
            {taka(draft.min)} – {taka(hi)}
          </span>
        </div>
        <div className="mt-3 px-1">
          <PriceRange look="sheet" max={ceiling} value={[draft.min, hi]} onChange={([a, b]) => set({ ...draft, min: a, max: b >= ceiling ? null : b })} labels={[t("Lowest price", "সর্বনিম্ন দাম"), t("Highest price", "সর্বোচ্চ দাম")]} />
        </div>
      </section>
      <label className="flex cursor-pointer items-center justify-between">
        <span className={title}>{t("In stock only", "শুধু স্টকে আছে")}</span>
        <input type="checkbox" checked={draft.inStock} onChange={() => set({ ...draft, inStock: !draft.inStock })} className="peer sr-only" />
        <span aria-hidden className="relative h-7 w-12 rounded-full bg-[#d6e7f2] transition-colors peer-checked:bg-[#0b2545] peer-focus-visible:ring-2 peer-focus-visible:ring-[#2b86cf] after:absolute after:left-[3px] after:top-[3px] after:h-[22px] after:w-[22px] after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5" />
      </label>
    </div>
  )
}

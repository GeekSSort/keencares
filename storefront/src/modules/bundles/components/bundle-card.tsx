"use client"

import { trackAdded } from "@lib/tracking/dom"
import { addBundleToCart, Bundle } from "@lib/data/bundles"
import { useT } from "@lib/i18n/client"
import { convertToLocale } from "@lib/util/money"
import { flyToCart } from "@lib/util/fly-to-cart"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import Image from "next/image"
import { useParams } from "next/navigation"
import { useRef, useState } from "react"

export const BUNDLE_THEME: Record<string, { bg: string; fg: string; chip: string }> = {
  green: { bg: "bg-blk-green", fg: "text-white", chip: "bg-blk-lime text-blk-ink" },
  lime: { bg: "bg-blk-lime", fg: "text-blk-ink", chip: "bg-blk-ink text-white" },
  rose: { bg: "bg-blk-lime", fg: "text-blk-ink", chip: "bg-blk-ink text-white" },
  sky: { bg: "bg-blk-paper", fg: "text-blk-ink", chip: "bg-blk-ink text-white" },
  sun: { bg: "bg-blk-lime", fg: "text-blk-ink", chip: "bg-blk-ink text-white" },
  cobalt: { bg: "bg-blk-green", fg: "text-white", chip: "bg-blk-lime text-blk-ink" },
  ink: { bg: "bg-blk-ink", fg: "text-white", chip: "bg-blk-lime text-blk-ink" },
}

/** One bundle: stacked product photos, the maths (normal vs bundle price) and "Add bundle". */
export default function BundleCard({ bundle, currency = "bdt", compact = false }: { bundle: Bundle; currency?: string; compact?: boolean }) {
  const tr = useT()
  const { countryCode } = useParams() as { countryCode: string }
  const t = BUNDLE_THEME[bundle.theme] || BUNDLE_THEME.green
  const [state, setState] = useState<"idle" | "adding" | "done" | "error">("idle")
  const [msg, setMsg] = useState("")
  const ref = useRef<HTMLDivElement>(null)
  const money = (n: number) => convertToLocale({ amount: n, currency_code: currency })

  const add = async () => {
    setState("adding")
    const r = await addBundleToCart(bundle.id, countryCode)
    // the photos fly only when the bundle really went into the bag
    if (r.ok)
      trackAdded(
        bundle.lines.map((l) => ({ item_id: l.variant_id, item_group_id: l.product_id, item_name: l.title, item_variant: bundle.title, price: Number(l.bundle_unit_price ?? l.unit_price), quantity: Number(l.quantity) || 1 })),
        "bundle"
      )
    if (r.ok) ref.current?.querySelectorAll<HTMLImageElement>("[data-bundle-img] img").forEach((img, i) => setTimeout(() => flyToCart(img), i * 110))
    setState(r.ok ? "done" : "error")
    setMsg(r.error || "")
    if (r.ok) setTimeout(() => setState("idle"), 2400)
  }

  return (
    <div ref={ref} className={`group relative flex h-full flex-col overflow-hidden rounded-[24px] small:rounded-[32px] border-2 border-blk-ink ${t.bg} ${t.fg} p-4 small:p-6 small:shadow-[6px_6px_0_rgb(var(--kc-shadow))] transition-transform duration-500 hover:-translate-y-1`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {bundle.badge && <span className={`mb-2 inline-block -rotate-2 rounded-full px-3 py-0.5 text-[12px] font-black uppercase tracking-wide ${t.chip}`}>{bundle.badge}</span>}
          <h3 className={`kc-shout leading-[0.95] ${compact ? "text-[32px]" : "text-[28px] small:text-[44px]"}`}>{bundle.title}</h3>
          {bundle.description && <p className="mt-1.5 text-[16px] font-medium opacity-85 line-clamp-2">{bundle.description}</p>}
        </div>
        <span className="flex h-16 w-16 shrink-0 rotate-6 flex-col items-center justify-center rounded-full border-2 border-blk-ink bg-white text-blk-ink transition-transform duration-500 group-hover:rotate-[-6deg] group-hover:scale-110">
          <span className="text-[12px] font-black uppercase leading-none">{tr("Save", "ছাড়")}</span>
          <span className="text-[18px] font-black leading-none">{bundle.saving_percent}%</span>
        </span>
      </div>

      <ul className="mt-5 flex flex-wrap items-center gap-2">
        {bundle.lines.map((l, i) => (
          <li key={l.variant_id} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden className="text-[28px] font-black opacity-60">+</span>}
            <LocalizedClientLink href={`/products/${l.handle}`} title={l.title} data-bundle-img
              className="relative block h-20 w-20 overflow-hidden rounded-2xl border-2 border-blk-ink bg-white transition-transform duration-300 hover:-rotate-3 hover:scale-105 small:h-24 small:w-24 motion-safe:animate-kc-pop"
              style={{ animationDelay: `${i * 90}ms` }}>
              {l.thumbnail && <Image src={l.thumbnail} alt={l.title} fill sizes="96px" className="object-contain p-2" />}
              {l.quantity > 1 && <span className="absolute bottom-1 right-1 rounded-full bg-blk-ink px-1.5 text-[12px] font-black text-white">×{l.quantity}</span>}
            </LocalizedClientLink>
          </li>
        ))}
      </ul>

      {!compact && (
        <ul className="mt-4 grid gap-1 text-[14px]">
          {bundle.lines.map((l) => (
            <li key={l.variant_id} className="flex justify-between gap-3">
              <span className="line-clamp-1 opacity-85">{l.quantity > 1 ? `${l.quantity} × ` : ""}{l.title}</span>
              <span className="shrink-0 font-bold">{money(l.bundle_unit_price * l.quantity)}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-5">
        <div>
          <p className="text-[16px] font-bold line-through opacity-60">{money(bundle.original_total)}</p>
          <p className="kc-shout text-[32px] small:text-[40px] leading-none">{money(bundle.bundle_total)}</p>
        </div>
        <button
          onClick={add}
          disabled={state === "adding" || !bundle.available}
          className="inline-flex h-[52px] items-center justify-center gap-2 rounded-full border-2 border-blk-ink bg-white px-6 py-3.5 text-[16px] font-black text-blk-ink small:shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-all hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-60"
        >
          {!bundle.available ? tr("Out of stock", "স্টক শেষ") : state === "adding" ? tr("Adding…", "যোগ হচ্ছে…") : state === "done" ? <><Icon name="check" size={18} className="shrink-0" />{tr("Bundle added", "কম্বো যোগ হয়েছে")}</> : tr("Add bundle", "কম্বো নিন")}
        </button>
      </div>
      {state === "error" && <p role="alert" className="mt-2 rounded-full bg-white px-3 py-1 text-[14px] font-bold text-red-700">{msg}</p>}
      <p className="mt-3 text-[12px] font-semibold opacity-70">{tr(`You save ${money(bundle.saving)}`, `${money(bundle.saving)} সাশ্রয়`)}</p>
    </div>
  )
}

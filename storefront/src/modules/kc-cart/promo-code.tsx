"use client"

import { useT } from "@lib/i18n/client"
import { applyPromotions } from "@lib/data/cart"
import { must } from "@lib/util/must"
import { HttpTypes } from "@medusajs/types"
import { Icon } from "@modules/common/icons/kc-icons"
import { useState, useTransition } from "react"

/** Promo code box: apply / remove codes. */
export default function PromoCode({ cart, startOpen = false }: { cart: HttpTypes.StoreCart; startOpen?: boolean }) {
  const codes = (cart.promotions || []).filter((p) => p.code && !p.is_automatic).map((p) => p.code!) as string[]
  const [open, setOpen] = useState(startOpen || codes.length > 0)
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const t = useT()
  const apply = (next: string[]) =>
    start(async () => {
      setError(null)
      try {
        await must(applyPromotions(next))
        setCode("")
      } catch (e: any) {
        setError(e?.message?.includes("not found") || e?.message?.includes("invalid") ? t("That code isn't valid", "কোডটি সঠিক নয়") : e?.message || t("Couldn't apply the code", "কোডটি ব্যবহার করা যায়নি"))
      }
    })
  return (
    <div>
      {!open ? (
        <button onClick={() => setOpen(true)} className="flex min-h-[44px] items-center gap-1.5 text-[16px] font-semibold text-blk-leaf active:opacity-60 small:inline-block small:min-h-0 small:text-[14px] small:font-bold small:text-blk-ink small:underline small:underline-offset-4 small:hover:text-blk-leaf" data-testid="add-discount-button">
          <Icon name="tag" size={17} className="shrink-0 small:hidden" />
          {t("Have a promo code?", "প্রোমো কোড আছে?")}
        </button>
      ) : (
        <form
          className="flex gap-2 motion-safe:animate-kc-fade-up"
          onSubmit={(e) => {
            e.preventDefault()
            if (code.trim()) apply([...codes, code.trim().toUpperCase()])
          }}
        >
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder={t("Promo code", "প্রোমো কোড")} aria-label={t("Promo code", "প্রোমো কোড")} data-testid="discount-input"
            autoComplete="off" autoCapitalize="characters" enterKeyHint="go" autoFocus={startOpen}
            className="h-12 min-w-0 flex-1 rounded-xl border-2 border-blk-ink bg-white px-4 text-[16px] uppercase small:h-11 small:rounded-full small:text-[16px] outline-none focus:shadow-[0_0_0_4px_rgba(0,135,63,0.25)]" />
          <button disabled={pending || !code.trim()} className="h-12 rounded-xl border-2 border-blk-ink bg-blk-ink px-5 text-[16px] font-semibold text-white active:opacity-60 disabled:opacity-50 small:h-11 small:rounded-full small:px-4 small:text-[14px] small:font-bold" data-testid="discount-apply-button">
            {pending ? "…" : t("Apply", "ব্যবহার করুন")}
          </button>
        </form>
      )}
      {error && <p role="alert" className="mt-2 text-[14px] font-semibold text-red-700">{error}</p>}
      {codes.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {codes.map((c) => (
            <li key={c} className="inline-flex items-center gap-2 rounded-full border-2 border-blk-ink bg-blk-lime px-3 py-1 text-[14px] font-black motion-safe:animate-kc-pop">
              <Icon name="tag" size={14} className="shrink-0" />
              {c}
              <button onClick={() => apply(codes.filter((x) => x !== c))} aria-label={t(`Remove code ${c}`, `${c} কোড সরান`)} className="inline-flex hover:text-red-700"><Icon name="x" size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

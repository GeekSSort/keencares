"use client"

import { track } from "@lib/tracking/track"
import { useT } from "@lib/i18n/client"
import { applyPromotions } from "@lib/data/cart"
import { must } from "@lib/util/must"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { Icon } from "@modules/common/icons/kc-icons"
import { useState, useTransition } from "react"

/**
 * Promo code box: apply / remove codes. `embedded` is for a place inside another form (the checkout): the box is shown
 * open without taking the keyboard, it is not a form of its own, and no button or Enter key in it sends the outer one.
 */
export default function PromoCode({ cart, startOpen = false, embedded = false }: { cart: HttpTypes.StoreCart; startOpen?: boolean; embedded?: boolean }) {
  const codes = (cart.promotions || []).filter((p) => p.code && !p.is_automatic).map((p) => p.code!) as string[]
  const [open, setOpen] = useState(startOpen || embedded || codes.length > 0)
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const t = useT()
  const apply = (next: string[], typed?: string) =>
    start(async () => {
      setError(null)
      try {
        await must(applyPromotions(next))
        setCode("")
        if (typed) track("apply_promo_code", { coupon: typed, success: true })
      } catch (e: any) {
        if (typed) track("apply_promo_code", { coupon: typed, success: false, error_reason: /not found|invalid/i.test(e?.message || "") ? "invalid" : /expire/i.test(e?.message || "") ? "expired" : "not_applicable" })
        setError(e?.message?.includes("not found") || e?.message?.includes("invalid") ? t("That code isn't valid", "কোডটি সঠিক নয়") : e?.message || t("Couldn't apply the code", "কোডটি ব্যবহার করা যায়নি"))
      }
    })
  const add = () => {
    if (!pending && code.trim()) apply([...codes, code.trim().toUpperCase()], code.trim().toUpperCase())
  }
  const Box = embedded ? "div" : "form"
  // checkout, code already in (typed here or in the bag): say so and what it saves; an empty box beside it reads as "not applied yet"
  if (embedded && codes.length > 0) {
    const saved = Number(cart.discount_total || 0)
    return (
      <div aria-busy={pending}>
        <ul className="grid gap-2">
          {codes.map((c) => (
            <li key={c} className="flex items-center gap-3 rounded-xl border-2 border-blk-green bg-blk-sage py-1 pl-3 pr-1 motion-safe:animate-kc-fade-up">
              <Icon name="check" size={20} className="shrink-0 text-blk-leaf" />
              <span className="min-w-0 flex-1 break-words text-[16px] font-semibold">{t(`${c} applied`, `${c} কোড বসেছে`)}</span>
              <button type="button" disabled={pending} onClick={() => apply(codes.filter((x) => x !== c))} aria-label={t(`Remove code ${c}`, `${c} কোড সরান`)} className="min-h-[44px] shrink-0 rounded-lg px-3 text-[14px] font-semibold text-blk-ink/70 underline underline-offset-4 active:opacity-60 disabled:opacity-50">
                {t("Remove", "সরান")}
              </button>
            </li>
          ))}
        </ul>
        {saved > 0 && <p className="mt-2 text-[14px] font-semibold text-blk-leaf" data-testid="promo-saved">{t(`You save ${convertToLocale({ amount: saved, currency_code: cart.currency_code })}`, `আপনার সাশ্রয় ${convertToLocale({ amount: saved, currency_code: cart.currency_code })}`)}</p>}
        {error && <p role="alert" className="mt-2 text-[14px] font-semibold text-red-700">{error}</p>}
      </div>
    )
  }
  return (
    <div>
      {!open ? (
        <button type="button" onClick={() => setOpen(true)} className="flex min-h-[44px] items-center gap-1.5 text-[16px] font-semibold text-blk-leaf active:opacity-60 small:inline-block small:min-h-0 small:text-[14px] small:font-bold small:text-blk-ink small:underline small:underline-offset-4 small:hover:text-blk-leaf" data-testid="add-discount-button">
          <Icon name="tag" size={17} className="shrink-0 small:hidden" />
          {t("Have a promo code?", "প্রোমো কোড আছে?")}
        </button>
      ) : (
        <Box
          className="flex gap-2 motion-safe:animate-kc-fade-up"
          onSubmit={(e: React.FormEvent) => {
            e.preventDefault()
            add()
          }}
        >
          <input value={code} onChange={(e) => setCode(e.target.value)}
            onKeyDown={(e) => { if (embedded && e.key === "Enter") { e.preventDefault(); add() } }} placeholder={t("Promo code", "প্রোমো কোড")} aria-label={t("Promo code", "প্রোমো কোড")} data-testid="discount-input"
            autoComplete="off" autoCapitalize="characters" enterKeyHint="go" autoFocus={startOpen}
            className="h-12 min-w-0 flex-1 rounded-xl border-2 border-blk-ink bg-white px-4 text-[16px] uppercase small:h-11 small:rounded-full small:text-[16px] outline-none focus:shadow-[0_0_0_4px_rgba(0,135,63,0.25)]" />
          <button type={embedded ? "button" : "submit"} onClick={embedded ? add : undefined} disabled={pending || !code.trim()} className="h-12 rounded-xl border-2 border-blk-ink bg-blk-ink px-5 text-[16px] font-semibold text-white active:opacity-60 disabled:opacity-50 small:h-11 small:rounded-full small:px-4 small:text-[14px] small:font-bold" data-testid="discount-apply-button">
            {pending ? "…" : t("Apply", "ব্যবহার করুন")}
          </button>
        </Box>
      )}
      {error && <p role="alert" className="mt-2 text-[14px] font-semibold text-red-700">{error}</p>}
      {codes.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {codes.map((c) => (
            <li key={c} className="inline-flex items-center gap-2 rounded-full border-2 border-blk-ink bg-blk-lime px-3 py-1 text-[14px] font-black motion-safe:animate-kc-pop">
              <Icon name="tag" size={14} className="shrink-0" />
              {c}
              <button type="button" onClick={() => apply(codes.filter((x) => x !== c))} aria-label={t(`Remove code ${c}`, `${c} কোড সরান`)} className="inline-flex hover:text-red-700"><Icon name="x" size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

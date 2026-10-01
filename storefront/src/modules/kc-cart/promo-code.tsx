"use client"

import { applyPromotions } from "@lib/data/cart"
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
  const apply = (next: string[]) =>
    start(async () => {
      setError(null)
      try {
        await applyPromotions(next)
        setCode("")
      } catch (e: any) {
        setError(e?.message?.includes("not found") || e?.message?.includes("invalid") ? "That code isn't valid" : e?.message || "Couldn't apply the code")
      }
    })
  return (
    <div>
      {!open ? (
        <button onClick={() => setOpen(true)} className="flex min-h-[44px] items-center gap-1.5 text-[15px] font-semibold text-blk-green active:opacity-60 small:inline-block small:min-h-0 small:text-[14px] small:font-bold small:text-blk-ink small:underline small:underline-offset-4 small:hover:text-blk-green" data-testid="add-discount-button">
          <Icon name="tag" size={17} className="shrink-0 small:hidden" />
          Have a promo code?
        </button>
      ) : (
        <form
          className="flex gap-2 motion-safe:animate-kc-fade-up"
          onSubmit={(e) => {
            e.preventDefault()
            if (code.trim()) apply([...codes, code.trim().toUpperCase()])
          }}
        >
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Promo code" aria-label="Promo code" data-testid="discount-input"
            autoComplete="off" autoCapitalize="characters" enterKeyHint="go" autoFocus={startOpen}
            className="h-12 min-w-0 flex-1 rounded-xl border-2 border-blk-ink bg-white px-4 text-[16px] uppercase small:h-11 small:rounded-full small:text-[15px] outline-none focus:shadow-[0_0_0_4px_rgba(0,146,69,0.25)]" />
          <button disabled={pending || !code.trim()} className="h-12 rounded-xl border-2 border-blk-ink bg-blk-ink px-5 text-[16px] font-semibold text-white active:opacity-60 disabled:opacity-50 small:h-11 small:rounded-full small:px-4 small:text-[14px] small:font-bold" data-testid="discount-apply-button">
            {pending ? "…" : "Apply"}
          </button>
        </form>
      )}
      {error && <p role="alert" className="mt-2 text-[13px] font-semibold text-red-700">{error}</p>}
      {codes.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {codes.map((c) => (
            <li key={c} className="inline-flex items-center gap-2 rounded-full border-2 border-blk-ink bg-blk-lime px-3 py-1 text-[13px] font-black motion-safe:animate-kc-pop">
              <Icon name="tag" size={14} className="shrink-0" />
              {c}
              <button onClick={() => apply(codes.filter((x) => x !== c))} aria-label={`Remove code ${c}`} className="inline-flex hover:text-red-700"><Icon name="x" size={14} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

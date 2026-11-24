"use client"

import { addToCart } from "@lib/data/cart"
import { must } from "@lib/util/must"
import { useT } from "@lib/i18n/client"
import { friendlyError } from "@lib/util/friendly-error"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useParams } from "next/navigation"
import { useState, useTransition } from "react"

/** Puts one more of a product in the bag; once it is there the button becomes the way to the bag. */
export default function RefillButton({ variantId, label }: { variantId: string; label: string }) {
  const t = useT()
  const { countryCode } = useParams() as { countryCode: string }
  const [pending, start] = useTransition()
  const [done, setDone] = useState(false)
  const [problem, setProblem] = useState("")
  const refill = () =>
    start(async () => {
      setProblem("")
      try {
        await must(addToCart({ variantId, quantity: 1, countryCode }))
        setDone(true)
        navigator.vibrate?.(12)
        window.dispatchEvent(new Event("kc:cart-bump"))
        window.dispatchEvent(new Event("kc:cart-added"))
      } catch (e) {
        setProblem(friendlyError(e instanceof Error ? e.message : "", t("Could not add it. Please try again.", "যোগ করা যায়নি। আবার চেষ্টা করুন।"), t))
      }
    })
  if (done)
    return (
      <LocalizedClientLink href="/cart" className="inline-flex h-12 items-center justify-center rounded-full border-2 border-blk-ink bg-white px-5 text-[16px] font-bold motion-safe:animate-kc-pop">
        {t("In your bag. View bag", "ব্যাগে আছে। ব্যাগ দেখুন")}
      </LocalizedClientLink>
    )
  return (
    <div>
      <button type="button" onClick={refill} disabled={pending} data-testid="shelf-refill"
        className="inline-flex h-12 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-green px-5 text-[16px] font-bold text-white transition-transform hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60">
        {pending ? t("Adding…", "যোগ হচ্ছে…") : label}
      </button>
      {problem && <p role="alert" className="mt-2 text-[14px] font-bold text-red-700">{problem}</p>}
    </div>
  )
}

import { ArrowRightMini } from "@medusajs/icons"
import { T, useT } from "../../lib/lang"
import { taka } from "../../lib/kc"
import { type Line, tap } from "./types"

type Props = { lines: Line[]; openPayment: () => void; openReview: () => void; picking: boolean; review: boolean; total: number; units: number }

export function PayBar({ lines, openPayment, openReview, picking, review, total, units }: Props) {
  const tt = useT()
  return (
    <>
      {picking && !review && !!lines.length && (
        <div className="kc-pay-bar fixed inset-x-0 bottom-0 z-20 border-t border-ui-border-base bg-ui-bg-base px-3 pb-3 pt-2 lg:hidden">
        <div className="flex h-14 items-stretch overflow-hidden rounded-xl bg-[#00873F] text-white shadow-elevation-flyout">
          <button type="button" onClick={() => { if (window.matchMedia("(max-width: 767px)").matches) openReview(); else document.getElementById("kc-sale")?.scrollIntoView({ behavior: "smooth", block: "start" }) }}
            className={`txt-compact-medium-plus flex flex-1 flex-col items-start justify-center px-5 text-left tabular-nums ${tap}`}>
            <span className="text-[18px] font-semibold leading-none">{taka(total)}</span>
            <span className="mt-1 text-[12px] opacity-80">{units} {tt(units === 1 ? "item" : "items", "টি পণ্য")} · <T en="Review" bn="দেখুন" /></span>
          </button>
          <button type="button" onClick={() => { openPayment(); if (!window.matchMedia("(max-width: 767px)").matches) window.setTimeout(() => document.getElementById("kc-sale")?.scrollIntoView({ block: "start" }), 0) }}
            className={`flex items-center gap-1.5 bg-[#10201A] px-6 text-[16px] font-semibold ${tap}`}><T en="Pay" bn="টাকা নিন" /> <ArrowRightMini /></button>
        </div>
        </div>
      )}
    </>
  )
}

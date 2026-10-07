"use client"

import { redeemPoints } from "@lib/data/loyalty"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useT } from "@lib/i18n/client"
import { useState, useTransition } from "react"

/*
 * The Redeem button on the Loyalty page. It turns the whole balance into one single-use voucher
 * code; the code is shown here once, to copy into the bag or checkout (or to read out at the till).
 */
export default function RedeemButton({ balance }: { balance: number }) {
  const t = useT()
  const [pending, start] = useTransition()
  const [result, setResult] = useState<{ ok: boolean; text: string; taka?: number } | null>(null)
  const [copied, setCopied] = useState(false)

  const go = () =>
    start(async () => {
      setCopied(false)
      const r = await redeemPoints()
      setResult(r.ok ? { ok: true, text: r.code, taka: r.taka } : { ok: false, text: r.message })
    })

  if (result?.ok) {
    return (
      <div className="rounded-[24px] border-2 border-blk-ink bg-blk-lime p-5" data-testid="loyalty-voucher">
        <p className="text-[14px] font-bold uppercase tracking-wide">{t("Your voucher code", "আপনার ভাউচার কোড")}</p>
        <p className="kc-shout mt-1 text-[40px] leading-none tracking-tight">{result.text}</p>
        <p className="mt-2 text-[14px] text-blk-ink/80">
          {t(`${result.taka} taka off one order. The points are spent now — type the code in your bag or at checkout.`, `এক অর্ডারে ${result.taka} টাকা ছাড়। পয়েন্ট এখনই খরচ হয়েছে — ব্যাগে বা চেকআউটে কোডটি লিখুন।`)}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(result.text).then(() => setCopied(true)).catch(() => setCopied(false))
            }}
            className="inline-flex h-11 items-center rounded-full border-2 border-blk-ink bg-white px-5 text-[15px] font-bold"
          >
            {copied ? t("Copied", "কপি হয়েছে") : t("Copy the code", "কোড কপি করুন")}
          </button>
          <LocalizedClientLink href="/cart" className="inline-flex h-11 items-center rounded-full border-2 border-blk-ink bg-white px-5 text-[15px] font-bold">
            {t("Use it in the bag", "ব্যাগে ব্যবহার করুন")}
          </LocalizedClientLink>
        </div>
      </div>
    )
  }

  return (
    <div>
      <button
        type="button"
        onClick={go}
        disabled={pending}
        data-testid="loyalty-redeem"
        className="inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-green px-6 text-[16px] font-bold text-white transition-transform hover:-translate-y-0.5 disabled:opacity-60"
      >
        {pending ? t("Making your voucher", "ভাউচার তৈরি হচ্ছে") : t(`Redeem ${balance} points`, `${balance} পয়েন্ট খরচ করুন`)}
      </button>
      {result && !result.ok && <p className="mt-3 text-[14px] text-red-700">{result.text}</p>}
    </div>
  )
}

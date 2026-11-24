import { getT } from "@lib/i18n/server"

/**
 * "Pay with" line under the buy buttons: cash on delivery always, bKash and card only when the region really has those providers on
 * (the same list the checkout offers, so the product page never promises a way to pay that checkout does not have).
 */
export default async function PayChips({ providers }: { providers: { id: string }[] | null | undefined }) {
  const t = await getT()
  const has = (k: string) => (providers || []).some((p) => p.id.includes(k))
  const chips = [
    { label: t("Cash on delivery", "ক্যাশ অন ডেলিভারি"), cls: "border-blk-ink/15 bg-white text-blk-ink" },
    ...(has("bkash") ? [{ label: t("bKash", "বিকাশ"), cls: "border-[#E2136E] bg-[#E2136E] text-white" }] : []),
    ...(has("sslcommerz") ? [{ label: t("Card", "কার্ড"), cls: "border-blk-ink/15 bg-white text-blk-ink" }] : []),
  ]
  return (
    <div className="flex flex-wrap items-center gap-2 text-[14px] text-blk-ink/70 max-small:justify-center" data-testid="pay-chips">
      <span>{t("Pay with", "পেমেন্ট")}</span>
      {chips.map((c) => (
        <span key={c.label} className={`rounded-lg border px-2.5 py-1 font-bold ${c.cls}`}>{c.label}</span>
      ))}
    </div>
  )
}

import { HttpTypes } from "@medusajs/types"
import { getT } from "@lib/i18n/server"
import { returnsShort } from "@lib/site"

/**
 * Computers: three short fold-outs under the delivery box, so the questions a shopper has at the buy button (how do I take it, what is in
 * it, what if it is wrong) are answered without scrolling. Only what the product has is shown; delivery and returns always are. Phones have
 * the full list further down the page.
 */
export default async function BuyAccordion({ product }: { product: HttpTypes.StoreProduct }) {
  const t = await getT()
  const m = (product.metadata || {}) as Record<string, any>
  const rows = [
    m.kc_how_to_use && { id: "use", title: t("How to use", "ব্যবহারের নিয়ম"), body: String(m.kc_how_to_use) },
    m.kc_ingredients && { id: "ing", title: t("What is inside", "ভেতরে কী আছে"), body: String(m.kc_ingredients) },
    { id: "ret", title: t("Delivery and returns", "ডেলিভারি ও রিটার্ন"), body: t(`Cash on delivery, open the parcel before you pay. Returns: ${returnsShort("en")}.`, `ক্যাশ অন ডেলিভারি, পার্সেল খুলে দেখে টাকা দিন। রিটার্ন: ${returnsShort("bn")}।`) },
  ].filter(Boolean) as { id: string; title: string; body: string }[]
  return (
    <div className="hidden border-t-2 border-blk-ink/10 small:block" data-testid="buy-accordion">
      {rows.map((r, i) => (
        <details key={r.id} open={i === 0} className="group/acc border-b-2 border-blk-ink/10 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-3 text-[16px] font-bold">
            {r.title}
            <span aria-hidden className="text-[22px] font-semibold leading-none text-blk-ink/60 group-open/acc:hidden">+</span>
            <span aria-hidden className="hidden text-[22px] font-semibold leading-none text-blk-ink/60 group-open/acc:inline">–</span>
          </summary>
          <p className="line-clamp-6 whitespace-pre-line pb-4 text-[16px] leading-relaxed text-blk-ink/75">{r.body}</p>
        </details>
      ))}
    </div>
  )
}

"use client"

import { useT } from "@lib/i18n/client"
import { addToCart, deleteLineItem } from "@lib/data/cart"
import { must } from "@lib/util/must"
import { groupCartItems } from "@lib/util/cart-groups"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { useParams } from "next/navigation"
import { useEffect, useState, useTransition } from "react"
import LineItem, { DrawerOps, RemovedLine } from "./line-item"

/** Cart lines with bundle items grouped into one card. */
/** `card` (the bag drawer): each line is its own soft white card instead of a row in a divided list. */
export default function CartLines({ cart, compact = false, card = false, drawer }: { cart: HttpTypes.StoreCart; compact?: boolean; card?: boolean; drawer?: DrawerOps }) {
  const groups = groupCartItems(cart.items || [])
  const currency = cart.currency_code
  const countryCode = useParams().countryCode as string
  const t = useT()
  // the line just removed, offered back for a few seconds
  // ponytail: lives in this list, so it is lost when the last line goes and the empty-bag screen replaces the list; move to a page-level toast if that matters
  const [removed, setRemoved] = useState<RemovedLine | null>(null)
  const [restoring, restore] = useTransition()
  useEffect(() => {
    if (!removed) return
    const timer = setTimeout(() => setRemoved(null), 8000)
    return () => clearTimeout(timer)
  }, [removed])
  return (
    <>
      <ul className={card ? "grid grid-cols-[minmax(0,1fr)] gap-3" : "divide-y divide-blk-ink/10 small:divide-y-2 small:divide-dashed"}>
        {groups.map((g) =>
          g.kind === "item" ? (
            <LineItem key={g.key} item={g.item} currency={currency} compact={compact} card={card} onRemoved={setRemoved} drawer={drawer} />
          ) : (
            <BundleGroup key={g.key} group={g} currency={currency} compact={compact} />
          )
        )}
      </ul>
      <div role="status">
        {removed && (
          <p className="mt-2 flex items-center gap-3 rounded-2xl bg-blk-paper py-1 pl-4 pr-1 text-[14px] motion-safe:animate-kc-fade-up" data-testid="line-removed">
            <span className="min-w-0 flex-1 truncate">{t(`Removed ${removed.title}`, `${removed.title} সরানো হয়েছে`)}</span>
            <button
              type="button"
              disabled={restoring}
              onClick={() =>
                restore(async () => {
                  await must(addToCart({ variantId: removed.variantId, quantity: removed.quantity, countryCode })).catch(() => null)
                  setRemoved(null)
                })
              }
              className="h-11 shrink-0 rounded-full px-4 font-bold text-blk-leaf underline underline-offset-4 disabled:opacity-60"
            >
              {restoring ? t("Putting it back…", "ফেরত আনা হচ্ছে…") : t("Undo", "ফেরত আনুন")}
            </button>
          </p>
        )}
      </div>
    </>
  )
}

function BundleGroup({ group, currency, compact: _compact }: { group: Extract<ReturnType<typeof groupCartItems>[number], { kind: "bundle" }>; currency: string; compact: boolean }) {
  const [pending, start] = useTransition()
  const [gone, setGone] = useState(false)
  const t = useT()
  const money = (n: number) => convertToLocale({ amount: n, currency_code: currency })
  return (
    <li className={`pb-1 pt-3 small:py-3 transition-all duration-500 ${gone ? "translate-x-8 opacity-0" : "motion-safe:animate-kc-fade-up"}`}>
      <div className="pb-1 small:rounded-3xl small:border-2 small:border-blk-ink small:bg-blk-lime/40 small:px-3 small:pt-3">
        <div className="flex min-h-[32px] items-center justify-between gap-2 small:px-1">
          <p className="flex min-w-0 items-center gap-2 text-[16px] font-bold small:text-[14px] small:font-black">
            <span className="shrink-0 rounded-full bg-blk-lime px-2 py-0.5 text-[12px] font-bold text-blk-ink small:bg-blk-ink small:text-[12px] small:font-normal small:uppercase small:tracking-wide small:text-white">{t("Bundle", "কম্বো")}</span>
            <span className="truncate small:overflow-visible small:whitespace-normal">{group.title}</span>
          </p>
          <button
            onClick={() => { setGone(true); start(async () => { await must(deleteLineItem(group.items[0].id)).catch(() => setGone(false)) }) }}
            disabled={pending}
            className="-mr-2 shrink-0 rounded-lg px-2 py-1.5 text-[16px] font-semibold text-red-600 active:bg-red-600/10 small:mr-0 small:rounded-none small:p-0 small:text-[14px] small:font-bold small:text-blk-ink/70 small:hover:text-red-700 small:hover:underline"
          >
            {t("Remove bundle", "কম্বো সরান")}
          </button>
        </div>
        <ul className="divide-y divide-blk-ink/10">
          {group.items.map((i) => <LineItem key={i.id} item={i} currency={currency} compact locked />)}
        </ul>
        {group.compare > group.total && (
          <p className="flex justify-between border-t border-blk-ink/10 py-2 text-[14px] font-bold small:border-t-2 small:border-dashed small:border-blk-ink/20 small:px-1">
            <span className="text-blk-leaf">{t("Bundle saving", "কম্বোতে সাশ্রয়")}</span>
            <span className="text-blk-leaf">−{money(group.compare - group.total)}</span>
          </p>
        )}
      </div>
    </li>
  )
}

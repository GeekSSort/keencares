"use client"

import { deleteLineItem } from "@lib/data/cart"
import { groupCartItems } from "@lib/util/cart-groups"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { useState, useTransition } from "react"
import LineItem from "./line-item"

/** Cart lines with bundle items grouped into one card. */
export default function CartLines({ cart, compact = false }: { cart: HttpTypes.StoreCart; compact?: boolean }) {
  const groups = groupCartItems(cart.items || [])
  const currency = cart.currency_code
  return (
    <ul className="divide-y divide-blk-ink/10 small:divide-y-2 small:divide-dashed">
      {groups.map((g) =>
        g.kind === "item" ? (
          <LineItem key={g.key} item={g.item} currency={currency} compact={compact} />
        ) : (
          <BundleGroup key={g.key} group={g} currency={currency} compact={compact} />
        )
      )}
    </ul>
  )
}

function BundleGroup({ group, currency, compact }: { group: Extract<ReturnType<typeof groupCartItems>[number], { kind: "bundle" }>; currency: string; compact: boolean }) {
  const [pending, start] = useTransition()
  const [gone, setGone] = useState(false)
  const money = (n: number) => convertToLocale({ amount: n, currency_code: currency })
  return (
    <li className={`pb-1 pt-3 small:py-3 transition-all duration-500 ${gone ? "translate-x-8 opacity-0" : "motion-safe:animate-kc-fade-up"}`}>
      <div className="pb-1 small:rounded-3xl small:border-2 small:border-blk-ink small:bg-blk-lime/40 small:px-3 small:pt-3">
        <div className="flex min-h-[32px] items-center justify-between gap-2 small:px-1">
          <p className="flex min-w-0 items-center gap-2 text-[15px] font-bold small:text-[14px] small:font-black">
            <span className="shrink-0 rounded-full bg-blk-lime px-2 py-0.5 text-[12px] font-bold text-blk-ink small:bg-blk-ink small:text-[11px] small:font-normal small:uppercase small:tracking-wide small:text-white">Bundle</span>
            <span className="truncate small:overflow-visible small:whitespace-normal">{group.title}</span>
          </p>
          <button
            onClick={() => { setGone(true); start(async () => { await deleteLineItem(group.items[0].id).catch(() => setGone(false)) }) }}
            disabled={pending}
            className="-mr-2 shrink-0 rounded-lg px-2 py-1.5 text-[15px] font-semibold text-red-600 active:bg-red-600/10 small:mr-0 small:rounded-none small:p-0 small:text-[13px] small:font-bold small:text-blk-ink/60 small:hover:text-red-700 small:hover:underline"
          >
            Remove bundle
          </button>
        </div>
        <ul className="divide-y divide-blk-ink/10">
          {group.items.map((i) => <LineItem key={i.id} item={i} currency={currency} compact locked />)}
        </ul>
        {group.compare > group.total && (
          <p className="flex justify-between border-t border-blk-ink/10 py-2 text-[13px] font-bold small:border-t-2 small:border-dashed small:border-blk-ink/20 small:px-1">
            <span className="text-blk-green">Bundle saving</span>
            <span className="text-blk-green">−{money(group.compare - group.total)}</span>
          </p>
        )}
      </div>
    </li>
  )
}

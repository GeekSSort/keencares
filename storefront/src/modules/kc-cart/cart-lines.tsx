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
    <ul className="divide-y-2 divide-dashed divide-blk-ink/10">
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
    <li className={`py-3 transition-all duration-500 ${gone ? "translate-x-8 opacity-0" : "motion-safe:animate-kc-fade-up"}`}>
      <div className="rounded-3xl border-2 border-blk-ink bg-blk-lime/40 px-3 pb-1 pt-3">
        <div className="flex items-center justify-between gap-2 px-1">
          <p className="flex items-center gap-2 text-[14px] font-black">
            <span className="rounded-full bg-blk-ink px-2 py-0.5 text-[11px] uppercase tracking-wide text-white">Bundle</span>
            {group.title}
          </p>
          <button
            onClick={() => { setGone(true); start(async () => { await deleteLineItem(group.items[0].id).catch(() => setGone(false)) }) }}
            disabled={pending}
            className="text-[13px] font-bold text-blk-ink/60 hover:text-red-700 hover:underline"
          >
            Remove bundle
          </button>
        </div>
        <ul className="divide-y divide-blk-ink/10">
          {group.items.map((i) => <LineItem key={i.id} item={i} currency={currency} compact locked />)}
        </ul>
        {group.compare > group.total && (
          <p className="flex justify-between border-t-2 border-dashed border-blk-ink/20 px-1 py-2 text-[13px] font-bold">
            <span className="text-blk-green">Bundle saving</span>
            <span className="text-blk-green">−{money(group.compare - group.total)}</span>
          </p>
        )}
      </div>
    </li>
  )
}

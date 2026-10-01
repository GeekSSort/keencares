"use client"

import { addToCart } from "@lib/data/cart"
import { flyToCart } from "@lib/util/fly-to-cart"
import { getProductPrice } from "@lib/util/get-product-price"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import Image from "next/image"
import { useParams } from "next/navigation"
import { useMemo, useRef, useState } from "react"

type Line = { product: HttpTypes.StoreProduct; variantId: string; price: number; currency: string }

const lineFor = (p: HttpTypes.StoreProduct): Line | null => {
  const v: any = p.variants?.[0]
  if (!v || (p.variants?.length ?? 0) !== 1) return null
  if (v.manage_inventory && !v.allow_backorder && (v.inventory_quantity ?? 0) <= 0) return null
  if (p.metadata?.kc_restricted === true || p.metadata?.kc_restricted === "true") return null
  const price = getProductPrice({ product: p, variantId: v.id }).variantPrice
  if (!price) return null
  return { product: p, variantId: v.id, price: price.calculated_price_number, currency: price.currency_code }
}

/** "Frequently bought together": this product + up to 2 others, tick what you want, add in one go. */
export default function BoughtTogether({
  product,
  others,
  fromOrders,
}: {
  product: HttpTypes.StoreProduct
  others: HttpTypes.StoreProduct[]
  fromOrders: boolean
}) {
  const { countryCode } = useParams() as { countryCode: string }
  const lines = useMemo(() => [product, ...others].map(lineFor).filter((l): l is Line => !!l).slice(0, 3), [product, others])
  const [picked, setPicked] = useState<Record<string, boolean>>(() => Object.fromEntries(lines.map((l) => [l.variantId, true])))
  const [state, setState] = useState<"idle" | "adding" | "done">("idle")
  const box = useRef<HTMLDivElement>(null)
  const phoneBox = useRef<HTMLDivElement>(null)

  if (lines.length < 2 || lines[0].product.id !== product.id) return null
  const chosen = lines.filter((l) => picked[l.variantId])
  const total = chosen.reduce((s, l) => s + l.price, 0)
  const money = (n: number) => convertToLocale({ amount: n, currency_code: lines[0].currency })

  const addAll = async () => {
    setState("adding")
    const root = phoneBox.current?.offsetParent ? phoneBox.current : box.current
    root?.querySelectorAll<HTMLImageElement>("[data-fbt-img] img").forEach((img, i) => {
      if (picked[lines[i]?.variantId]) setTimeout(() => flyToCart(img), i * 120)
    })
    for (const l of chosen) await addToCart({ variantId: l.variantId, quantity: 1, countryCode })
    setState("done")
    setTimeout(() => setState("idle"), 2200)
  }

  const toggle = (id: string) => setPicked((p) => ({ ...p, [id]: !p[id] }))
  const label = state === "adding" ? "Adding…" : state === "done" ? "Added to bag" : chosen.length === 1 ? "Add to bag" : `Add all ${chosen.length}`

  return (
    <>
    {/* phones: horizontal cards + one clear action */}
    <section ref={phoneBox} aria-labelledby="fbt-title-m" className="small:hidden">
      <div className="mb-3 text-center">
        <h2 id="fbt-title-m" className="text-[21px] font-extrabold leading-tight tracking-[-0.01em]">Bought together</h2>
        {fromOrders && <p className="text-[13px] text-blk-ink/70">Based on real KeenCares orders</p>}
      </div>
      <ul className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 no-scrollbar xsmall:-mx-6 xsmall:px-6">
        {lines.map((l, i) => {
          const on = !!picked[l.variantId]
          return (
            <li key={l.variantId} className="w-[132px] shrink-0 snap-start">
              <label className={`block cursor-pointer transition-opacity duration-200 ${on ? "" : "opacity-45"}`}>
                <input
                  type="checkbox"
                  className="peer sr-only"
                  checked={on}
                  disabled={i === 0}
                  onChange={() => toggle(l.variantId)}
                  aria-label={`${i === 0 ? "This item: " : ""}${l.product.title}`}
                />
                <span data-fbt-img className="relative block aspect-square overflow-hidden rounded-2xl bg-blk-paper transition-transform active:scale-[0.97] peer-focus-visible:ring-2 peer-focus-visible:ring-blk-green">
                  {l.product.thumbnail && <Image src={l.product.thumbnail} alt="" fill sizes="132px" className="object-contain p-3 mix-blend-multiply" />}
                  <span
                    className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full transition-colors duration-200 ${
                      on ? "bg-blk-green text-white" : "bg-white text-transparent ring-1 ring-inset ring-blk-ink/20"
                    }`}
                  >
                    <Icon name="check" size={14} />
                  </span>
                  {i === 0 && <span className="absolute bottom-2 left-2 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-blk-ink">This item</span>}
                </span>
                <span className="mt-2 block text-[13px] leading-snug line-clamp-2">{l.product.title}</span>
                <span className="mt-0.5 block text-[15px] font-bold tabular-nums">{money(l.price)}</span>
              </label>
            </li>
          )
        })}
      </ul>
      <div className="mt-3 flex items-center gap-3 rounded-2xl bg-blk-paper p-3 pl-4">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] text-blk-ink/70">
            Total for {chosen.length} item{chosen.length === 1 ? "" : "s"}
          </p>
          <p key={total} className="text-[19px] font-extrabold tabular-nums leading-tight">{money(total)}</p>
        </div>
        <button
          type="button"
          onClick={addAll}
          disabled={state === "adding"}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-blk-green px-5 text-[15px] font-bold text-white transition-transform active:scale-[0.97] disabled:opacity-60"
        >
          {state === "done" && <Icon name="check" size={18} className="shrink-0" />}
          {label}
        </button>
      </div>
    </section>
    <section ref={box} aria-labelledby="fbt-title" className="hidden rounded-[32px] border-2 border-blk-ink bg-blk-paper p-5 small:block small:p-8">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="fbt-title" className="kc-shout text-[36px] small:text-[52px] leading-none">Frequently bought together</h2>
        {fromOrders && <p className="text-[14px] font-bold text-blk-ink/70">Based on real KeenCares orders</p>}
      </div>

      <div className="mt-6 flex flex-col gap-6 medium:flex-row medium:items-center medium:gap-10">
        <ul className="flex items-start gap-2 overflow-x-auto pb-1 small:flex-wrap small:items-center small:gap-4">
          {lines.map((l, i) => {
            const on = !!picked[l.variantId]
            return (
              <li key={l.variantId} className="flex shrink-0 items-center gap-2 small:gap-4">
                {i > 0 && <span aria-hidden className="kc-shout text-[28px] small:text-[40px] text-blk-ink/70">+</span>}
                <label className={`group relative block w-[92px] cursor-pointer small:w-[170px] transition-all duration-300 ${on ? "" : "opacity-40 grayscale"}`}>
                  <input
                    type="checkbox"
                    className="peer sr-only"
                    checked={on}
                    disabled={i === 0}
                    onChange={() => setPicked((p) => ({ ...p, [l.variantId]: !p[l.variantId] }))}
                    aria-label={`${i === 0 ? "This item: " : ""}${l.product.title}`}
                  />
                  <span data-fbt-img className="relative block aspect-square overflow-hidden rounded-3xl border-2 border-blk-ink bg-white transition-transform duration-300 group-hover:-rotate-2 peer-focus-visible:ring-4 peer-focus-visible:ring-blk-green/40">
                    {l.product.thumbnail && <Image src={l.product.thumbnail} alt="" fill sizes="170px" className="object-contain p-3" />}
                    <span className={`absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 border-blk-ink transition-all duration-300 ${on ? "scale-100 bg-blk-green text-white" : "scale-90 bg-white text-transparent"}`}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="4" aria-hidden><path d="m5 12 5 5 9-10" /></svg>
                    </span>
                  </span>
                  <span className="mt-2 block text-[12px] small:text-[13px] font-semibold leading-snug line-clamp-2">
                    {i === 0 ? <b className="hidden small:inline">This item: </b> : null}
                    {i === 0 ? l.product.title : <LocalizedClientLink href={`/products/${l.product.handle}`} className="hover:underline">{l.product.title}</LocalizedClientLink>}
                  </span>
                  <span className="text-[15px] font-black">{money(l.price)}</span>
                </label>
              </li>
            )
          })}
        </ul>

        <div className="w-full rounded-3xl border-2 border-blk-ink bg-white p-5 shadow-[5px_5px_0_rgb(var(--kc-shadow))] medium:w-[300px] medium:shrink-0">
          <p className="text-[14px] font-bold text-blk-ink/70">Total for {chosen.length} item{chosen.length === 1 ? "" : "s"}</p>
          <p key={total} className="kc-shout text-[44px] leading-tight motion-safe:animate-kc-pop">{money(total)}</p>
          <button
            onClick={addAll}
            disabled={state === "adding"}
            className="mt-3 inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full border-2 border-blk-ink bg-blk-green py-3.5 text-[16px] font-black text-white transition-all hover:-translate-y-0.5 hover:bg-blk-ink disabled:opacity-60"
          >
            {state === "adding" ? "Adding…" : state === "done" ? <><Icon name="check" size={18} className="shrink-0" />Added to bag</> : chosen.length === 1 ? "Add to bag" : `Add all ${chosen.length} to bag`}
          </button>
        </div>
      </div>
    </section>
    </>
  )
}

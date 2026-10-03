"use client"

import { addToCart } from "@lib/data/cart"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { orderStage } from "@modules/account/components/order-row"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import { LargeTitle, ListGroup, ListRow } from "@modules/mobile/list"
import Image from "next/image"
import { useParams } from "next/navigation"
import { useState } from "react"

const PAY: Record<string, string> = { pp_system_default: "Cash on Delivery", pp_bkash_bkash: "bKash", pp_sslcommerz_sslcommerz: "Card / mobile banking" }
const STEPS = ["Placed", "Confirmed", "On the way", "Delivered"]

export default function OrderDetailsTemplate({ order }: { order: HttpTypes.StoreOrder }) {
  const { countryCode } = useParams() as { countryCode: string }
  const [again, setAgain] = useState<"idle" | "busy" | "done">("idle")
  const money = (n: number) => convertToLocale({ amount: n, currency_code: order.currency_code })
  const stage = orderStage(order)
  const at = STEPS.indexOf(stage.label)
  const provider = (order.payment_collections || []).flatMap((p) => p.payments || [])[0]?.provider_id || "pp_system_default"
  const a = order.shipping_address
  const courier: any = (order.metadata as any)?.kc_courier

  const buyAgain = async () => {
    setAgain("busy")
    for (const i of order.items || []) if (i.variant_id) await addToCart({ variantId: i.variant_id, quantity: Number(i.quantity), countryCode }).catch(() => null)
    setAgain("done")
    window.dispatchEvent(new Event("kc:cart-bump"))
  }

  const placed = new Date(order.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })

  return (
    <>
    {/* phones: large title + grouped lists */}
    <div className="grid gap-7 small:hidden">
      <div className="-mx-4 -mb-3">
        <LargeTitle title={`Order #${order.display_id}`} sub={`Placed ${placed}`} />
      </div>

      {stage.label === "Cancelled" ? (
        <p className="rounded-2xl kc-light bg-red-100 px-4 py-3 text-[16px] font-semibold">This order was cancelled.</p>
      ) : (
        <div className="rounded-2xl bg-white px-4 py-4">
          <div className="flex items-center justify-between">
            <p className="text-[16px] font-semibold">{stage.label}</p>
            <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-bold ${stage.colour}`}>{at + 1} of {STEPS.length}</span>
          </div>
          <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label="Order progress">
            {STEPS.map((s, i) => (
              <li key={s} className="min-w-0">
                <span className={`block h-1.5 rounded-full ${i <= at ? "bg-blk-green" : "bg-blk-ink/10"}`} />
                <span className={`mt-1.5 block truncate text-[12px] ${i <= at ? "font-semibold" : "text-blk-ink/70"}`}>{s}</span>
              </li>
            ))}
          </ol>
        </div>
      )}

      {courier && (
        <ListGroup title="Courier">
          <ListRow
            title={courier.name === "pathao" ? "Pathao" : "Steadfast"}
            subtitle={`Tracking ${courier.tracking_code}`}
            icon="truck"
            tint="bg-blk-green text-white"
            href={courier.tracking_url || undefined}
            external
          />
        </ListGroup>
      )}

      <ListGroup title={`${(order.items || []).length} item${(order.items || []).length === 1 ? "" : "s"}`}>
        {(order.items || []).map((i) => (
          <LocalizedClientLink key={i.id} href={`/products/${i.product_handle}`} className="flex items-center gap-3 px-4 py-3 transition-colors active:bg-blk-paper">
            <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-kc-mint">
              {i.thumbnail && <Image src={i.thumbnail} alt="" fill sizes="48px" className="object-contain p-1 mix-blend-multiply" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] leading-snug line-clamp-2">{i.product_title || i.title}</span>
              <span className="mt-0.5 block text-[14px] text-blk-ink/70">
                {i.quantity} × {money(Number(i.unit_price))}
                {(i.metadata as any)?.kc_bundle_title ? " · Bundle" : ""}
              </span>
            </span>
            <span className="shrink-0 text-[16px] font-semibold">{money(Number(i.unit_price) * Number(i.quantity))}</span>
          </LocalizedClientLink>
        ))}
      </ListGroup>

      <ListGroup title="Summary">
        <ListRow title="Items" value={money(Number(order.item_subtotal ?? order.subtotal))} />
        {Number(order.discount_total) > 0 && <ListRow title="Discount" value={<span className="text-blk-leaf">−{money(Number(order.discount_total))}</span>} />}
        <ListRow title="Delivery" value={Number(order.shipping_total) ? money(Number(order.shipping_total)) : "Free"} />
        <ListRow title={<b>Total</b>} value={<span className="text-[16px] font-bold text-blk-ink">{money(Number(order.total))}</span>} />
      </ListGroup>

      <ListGroup title="Delivery & payment">
        <ListRow
          title={[a?.first_name, a?.last_name].filter(Boolean).join(" ") || "Delivery address"}
          subtitle={<>{[a?.address_1, a?.address_2, a?.city].filter(Boolean).join(", ")}{a?.phone ? <><br />{a.phone}</> : null}</>}
          icon="pin"
          tint="bg-blk-ink text-white"
        />
        <ListRow title={PAY[provider] || provider} subtitle="Payment" icon={provider === "pp_system_default" ? "cash" : "card"} tint="bg-blk-lime text-blk-ink" />
      </ListGroup>

      <ListGroup>
        <ListRow
          title={again === "busy" ? "Adding…" : again === "done" ? "Added to bag" : "Buy again"}
          icon={again === "done" ? "check" : "repeat"}
          tint="bg-blk-lime text-blk-ink"
          onClick={again === "busy" ? undefined : buyAgain}
          chevron={false}
        />
        <ListRow title="Invoice" subtitle="Print or save as PDF" icon="receipt" tint="bg-blk-ink/10 text-blk-ink" href={`/${countryCode}/order/${order.id}/invoice`} external />
        <ListRow title="Track this order" icon="pin" tint="bg-blk-green text-white" href="/track" />
        <ListRow title="Get help" icon="chat" tint="bg-blk-green text-white" href="/contact" />
      </ListGroup>
    </div>

    <div className="hidden gap-6 small:grid" data-testid="order-details-container">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 className="kc-shout text-[44px] leading-none">Order #{order.display_id}</h2>
          <span className={`rounded-full border-2 border-blk-ink px-3 py-1 text-[14px] font-black ${stage.colour}`}>{stage.label}</span>
        </div>
        <LocalizedClientLink href="/account/orders" className="text-[14px] font-bold underline underline-offset-4" data-testid="back-to-overview-button">← All orders</LocalizedClientLink>
      </div>
      <p className="-mt-4 text-[14px] text-blk-ink/70">Placed {new Date(order.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</p>

      {stage.label !== "Cancelled" && (
        <ol className="grid grid-cols-4 gap-2 rounded-[24px] border-2 border-blk-ink bg-white p-5">
          {STEPS.map((s, i) => (
            <li key={s} className="relative flex flex-col items-center text-center">
              {i > 0 && <span className={`absolute right-1/2 top-4 h-1 w-full -translate-y-1/2 ${i <= at ? "bg-blk-green" : "bg-blk-ink/10"}`} aria-hidden />}
              <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 border-blk-ink text-[14px] font-black motion-safe:animate-kc-pop ${i <= at ? "bg-blk-green text-white" : i === at + 1 ? "bg-blk-lime" : "bg-white"}`} style={{ animationDelay: `${i * 120}ms` }}>
                {i <= at ? <Icon name="check" size={16} /> : i + 1}
              </span>
              <span className={`mt-2 text-[12px] font-bold small:text-[14px] ${i <= at ? "" : "text-blk-ink/70"}`}>{s}</span>
            </li>
          ))}
        </ol>
      )}
      {courier && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-blk-paper px-5 py-4">
          <p className="text-[16px]"><b>{courier.name === "pathao" ? "Pathao" : "Steadfast"}</b> · tracking <b>{courier.tracking_code}</b></p>
          {courier.tracking_url && <a href={courier.tracking_url} target="_blank" rel="noreferrer" className="rounded-full border-2 border-blk-ink bg-white px-4 py-1.5 text-[14px] font-bold">Courier tracking ↗</a>}
        </div>
      )}

      <div className="rounded-[24px] border-2 border-blk-ink bg-white p-5">
        <ul className="divide-y-2 divide-dashed divide-blk-ink/10">
          {(order.items || []).map((i) => (
            <li key={i.id} className="flex items-center gap-3 py-3" data-testid="product-row">
              <LocalizedClientLink href={`/products/${i.product_handle}`} className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 border-blk-ink bg-kc-mint">
                {i.thumbnail && <Image src={i.thumbnail} alt="" fill sizes="64px" className="object-contain p-1.5 mix-blend-multiply" />}
              </LocalizedClientLink>
              <span className="min-w-0 flex-1 text-[16px] font-semibold leading-snug">{i.product_title || i.title}
                {(i.metadata as any)?.kc_bundle_title && <span className="ml-2 rounded-full bg-blk-lime px-2 text-[12px] font-black">Bundle</span>}
              </span>
              <span className="text-right text-[16px]"><span className="text-blk-ink/70">{i.quantity} ×</span> <b>{money(Number(i.unit_price))}</b></span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 grid gap-1.5 border-t-2 border-blk-ink pt-3 text-[16px]">
          <div className="flex justify-between"><dt className="text-blk-ink/70">Items</dt><dd className="font-bold">{money(Number(order.item_subtotal ?? order.subtotal))}</dd></div>
          {Number(order.discount_total) > 0 && <div className="flex justify-between text-blk-leaf"><dt>Discount</dt><dd className="font-bold">−{money(Number(order.discount_total))}</dd></div>}
          <div className="flex justify-between"><dt className="text-blk-ink/70">Delivery</dt><dd className="font-bold">{Number(order.shipping_total) ? money(Number(order.shipping_total)) : "Free"}</dd></div>
          <div className="flex items-baseline justify-between pt-1"><dt className="text-[16px] font-black">Total</dt><dd className="kc-shout text-[32px] leading-none">{money(Number(order.total))}</dd></div>
        </dl>
      </div>

      <div className="grid gap-4 small:grid-cols-2">
        <div className="rounded-[24px] border-2 border-blk-ink bg-blk-paper p-5 text-[16px]">
          <p className="font-black">Delivery address</p>
          <p className="mt-1">{[a?.first_name, a?.last_name].filter(Boolean).join(" ")} · {a?.phone}</p>
          <p className="text-blk-ink/70">{[a?.address_1, a?.address_2, a?.city].filter(Boolean).join(", ")}</p>
        </div>
        <div className="rounded-[24px] border-2 border-blk-ink bg-blk-paper p-5 text-[16px]">
          <p className="font-black">Payment</p>
          <p className="mt-1">{PAY[provider] || provider}</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-3">
        <button onClick={buyAgain} disabled={again === "busy"} className="inline-flex h-12 items-center gap-2 rounded-full border-2 border-blk-ink bg-blk-lime px-6 font-black shadow-[3px_3px_0_rgb(var(--kc-shadow))] transition-transform hover:-translate-y-0.5 disabled:opacity-60">
          {again === "busy" ? "Adding…" : again === "done" ? <><Icon name="check" size={18} className="shrink-0" />Added to bag</> : <><Icon name="repeat" size={18} className="shrink-0" />Buy again</>}
        </button>
        <a href={`/${countryCode}/order/${order.id}/invoice`} target="_blank" rel="noreferrer" className="inline-flex h-12 items-center gap-2 rounded-full border-2 border-blk-ink bg-white px-6 font-bold"><Icon name="receipt" size={18} className="shrink-0" />Invoice</a>
        <LocalizedClientLink href="/track" className="inline-flex h-12 items-center gap-2 rounded-full border-2 border-blk-ink bg-white px-6 font-bold"><Icon name="pin" size={18} className="shrink-0" />Track</LocalizedClientLink>
      </div>
    </div>
    </>
  )
}

import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import Confetti from "@modules/order/components/confetti"
import Image from "next/image"

const PAY_LABEL: Record<string, string> = {
  pp_system_default: "Cash on Delivery",
  pp_bkash_bkash: "bKash",
  pp_sslcommerz_sslcommerz: "Card / mobile banking",
}

export default async function OrderCompletedTemplate({ order }: { order: HttpTypes.StoreOrder }) {
  const money = (n: number) => convertToLocale({ amount: n, currency_code: order.currency_code })
  const payments = (order.payment_collections || []).flatMap((pc) => pc.payments || [])
  const provider = payments[0]?.provider_id || "pp_system_default"
  const cod = provider === "pp_system_default"
  const a = order.shipping_address
  const name = a?.first_name || "there"
  const steps = [
    { label: "Order placed", done: true },
    { label: cod ? "Confirmed" : "Paid", done: !cod },
    { label: "Handed to courier", done: false },
    { label: "Delivered", done: false },
  ]
  const share = encodeURIComponent(`I just ordered from KeenCares — original supplements & skincare with cash on delivery ${process.env.NEXT_PUBLIC_BASE_URL || ""}`)

  return (
    <div className="pb-16" data-testid="order-complete-container">
      <section className="relative overflow-hidden border-b-2 border-blk-ink bg-blk-green text-white">
        <Confetti />
        <div className="content-container relative flex flex-col items-center py-12 text-center small:py-20">
          <svg viewBox="0 0 52 52" className="h-24 w-24 motion-safe:animate-kc-pop small:h-28 small:w-28" aria-hidden>
            <circle cx="26" cy="26" r="24" fill="#D4F53C" stroke="#10201A" strokeWidth="2" />
            <path d="M15 27l7 7 15-16" fill="none" stroke="#10201A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
              className="[stroke-dasharray:40] [stroke-dashoffset:40] motion-safe:animate-[kc-draw_.6s_.35s_ease-out_forwards] motion-reduce:[stroke-dashoffset:0]" />
          </svg>
          <p className="mt-6 text-[15px] font-bold uppercase tracking-[0.14em] text-blk-lime">Order #{order.display_id}</p>
          <h1 className="kc-shout mt-2 text-[56px] small:text-[104px] leading-[0.88]">Thank you, {name}!</h1>
          <p className="mt-4 max-w-xl text-[18px] font-medium text-white/90">
            {cod
              ? "Your order is in. We've sent you an SMS — tap the link in it to confirm, or we'll give you a quick call."
              : `Payment received with ${PAY_LABEL[provider] || "online payment"}. We're packing your order now.`}
          </p>
        </div>
      </section>

      <div className="content-container -mt-8 grid gap-6 small:grid-cols-[1.4fr_1fr]">
        <div className="grid gap-6 self-start">
          <div className="relative rounded-[28px] border-2 border-blk-ink bg-white p-6 shadow-[6px_6px_0_rgb(var(--kc-shadow))]">
            <p className="text-[17px] font-black">Where&apos;s my order?</p>
            <ol className="mt-5 grid grid-cols-4 gap-2">
              {steps.map((s, i) => (
                <li key={s.label} className="relative flex flex-col items-center text-center">
                  {i > 0 && <span className={`absolute right-1/2 top-4 h-1 w-full -translate-y-1/2 ${s.done ? "bg-blk-green" : "bg-blk-ink/10"}`} aria-hidden />}
                  <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 border-blk-ink text-[13px] font-black motion-safe:animate-kc-pop ${s.done ? "bg-blk-green text-white" : i === steps.findIndex((x) => !x.done) ? "bg-blk-lime" : "bg-white"}`} style={{ animationDelay: `${300 + i * 150}ms` }}>
                    {s.done ? <Icon name="check" size={16} /> : i + 1}
                  </span>
                  <span className={`mt-2 text-[12px] font-bold leading-tight small:text-[13px] ${s.done ? "" : "text-blk-ink/50"}`}>{s.label}</span>
                </li>
              ))}
            </ol>
            <p className="mt-5 flex gap-2 rounded-2xl bg-blk-paper px-4 py-3 text-[14px]">
              <Icon name="mobile" size={18} className="mt-px shrink-0" />
              <span>We&apos;ll text every update to <b>{a?.phone}</b>. You can also track it any time with your phone number and order number.</span>
            </p>
          </div>

          <div className="rounded-[28px] border-2 border-blk-ink bg-white p-6">
            <p className="text-[17px] font-black">Items</p>
            <ul className="mt-3 divide-y-2 divide-dashed divide-blk-ink/10">
              {(order.items || []).map((i, n) => (
                <li key={i.id} className="flex items-center gap-3 py-3 motion-safe:animate-kc-fade-up" style={{ animationDelay: `${n * 70}ms` }} data-testid="product-row">
                  <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 border-blk-ink bg-kc-mint">
                    {i.thumbnail && <Image src={i.thumbnail} alt="" fill sizes="64px" className="object-contain p-1.5 mix-blend-multiply" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold leading-snug line-clamp-2">{i.product_title || i.title}</span>
                    {(i.metadata as any)?.kc_bundle_title && <span className="mt-0.5 inline-block rounded-full bg-blk-lime px-2 text-[11px] font-black">Bundle: {(i.metadata as any).kc_bundle_title}</span>}
                  </span>
                  <span className="text-right text-[15px]"><span className="text-blk-ink/60">{i.quantity} ×</span> <b>{money(Number(i.unit_price))}</b></span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <aside className="grid gap-6 self-start">
          <div className="rounded-[28px] border-2 border-blk-ink bg-white p-6">
            <dl className="grid gap-2 text-[15px]">
              <div className="flex justify-between"><dt className="text-blk-ink/70">Items</dt><dd className="font-bold">{money(Number(order.item_subtotal ?? order.subtotal))}</dd></div>
              {Number(order.discount_total) > 0 && <div className="flex justify-between text-blk-green"><dt>Discount</dt><dd className="font-bold">−{money(Number(order.discount_total))}</dd></div>}
              <div className="flex justify-between"><dt className="text-blk-ink/70">Delivery</dt><dd className="font-bold">{Number(order.shipping_total) ? money(Number(order.shipping_total)) : "Free"}</dd></div>
              <div className="mt-1 flex items-baseline justify-between border-t-2 border-blk-ink pt-3"><dt className="text-[17px] font-black">{cod ? "Pay on delivery" : "Paid"}</dt><dd className="kc-shout text-[36px] leading-none">{money(Number(order.total))}</dd></div>
            </dl>
          </div>
          <div className="rounded-[28px] border-2 border-blk-ink bg-blk-paper p-6 text-[15px]">
            <p className="font-black">Delivering to</p>
            <p className="mt-1">{[a?.first_name, a?.last_name].filter(Boolean).join(" ")}</p>
            <p className="text-blk-ink/70">{[a?.address_1, a?.address_2, a?.city].filter(Boolean).join(", ")}</p>
            <p className="text-blk-ink/70">{a?.phone}</p>
            <p className="mt-3 font-black">Payment</p>
            <p className="text-blk-ink/70">{PAY_LABEL[provider] || provider}</p>
          </div>
          <div className="grid gap-3">
            <LocalizedClientLink href="/track" className="flex h-14 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime text-[17px] font-black shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-transform hover:-translate-y-0.5">Track this order</LocalizedClientLink>
            <LocalizedClientLink href="/store" className="flex h-14 items-center justify-center rounded-full border-2 border-blk-ink bg-white text-[17px] font-bold">Continue shopping</LocalizedClientLink>
            <a href={`/${order.shipping_address?.country_code || "bd"}/order/${order.id}/invoice`} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-full border-2 border-blk-ink/20 text-[15px] font-bold hover:border-blk-ink"><Icon name="receipt" size={18} className="shrink-0" />Invoice (print / save as PDF)</a>
            <a href={`https://wa.me/?text=${share}`} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-full text-[15px] font-bold text-blk-ink/70 hover:text-blk-green">Share KeenCares on WhatsApp</a>
          </div>
        </aside>
      </div>
    </div>
  )
}

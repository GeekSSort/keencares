import { isInsideDhaka } from "@lib/util/bd-districts"
import { getT } from "@lib/i18n/server"
import { shelfSubtotal } from "@lib/util/tax"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import { ListGroup, ListRow } from "@modules/mobile/list"
import { Track } from "@modules/layout/components/analytics"
import Suggestions from "@modules/common/components/suggestions"
import Confetti from "@modules/order/components/confetti"
import Image from "next/image"
import { publicPath } from "@lib/util/country-path"

export default async function OrderCompletedTemplate({ order }: { order: HttpTypes.StoreOrder }) {
  const t = await getT()
  const PAY_LABEL: Record<string, string> = {
    pp_system_default: t("Cash on Delivery", "ক্যাশ অন ডেলিভারি"),
    pp_bkash_bkash: t("bKash", "বিকাশ"),
    pp_sslcommerz_sslcommerz: t("Card / mobile banking", "কার্ড / মোবাইল ব্যাংকিং"),
  }
  const money = (n: number) => convertToLocale({ amount: n, currency_code: order.currency_code })
  const payments = (order.payment_collections || []).flatMap((pc) => pc.payments || [])
  const provider = payments[0]?.provider_id || "pp_system_default"
  const cod = provider === "pp_system_default"
  const a = order.shipping_address
  // the tracking page opens with this order already looked up
  const trackHref = `/track?phone=${encodeURIComponent(a?.phone || "")}&order=${order.display_id}`
  const thanks = t(`Thank you, ${a?.first_name || "there"}!`, a?.first_name ? `ধন্যবাদ, ${a.first_name}!` : "ধন্যবাদ!")
  const orderNo = t(`Order #${order.display_id}`, `অর্ডার #${order.display_id}`)
  const paidWith = PAY_LABEL[provider] || t("online payment", "অনলাইন পেমেন্ট")
  const lead = cod
    ? t("Your order is in. We'll confirm it with you shortly - keep your order number to track it any time.", "আপনার অর্ডার পেয়েছি। শীঘ্রই আমরা নিশ্চিত করব - অর্ডার নম্বরটি রাখুন, যেকোনো সময় ট্র্যাক করতে পারবেন।")
    : t(`Payment received with ${paidWith}. We're packing your order now.`, `${paidWith} এ পেমেন্ট পেয়েছি। আপনার অর্ডার এখন প্যাক হচ্ছে।`)
  const count = (order.items || []).length
  const free = t("Free", "ফ্রি")
  const payLine = cod ? t("Pay on delivery", "ডেলিভারিতে দেবেন") : t("Paid", "পেমেন্ট হয়েছে")
  const steps = [
    { label: t("Order placed", "অর্ডার হয়েছে"), done: true },
    { label: cod ? t("Confirmed", "নিশ্চিত") : t("Paid", "পেমেন্ট হয়েছে"), done: !cod },
    { label: t("Handed to courier", "কুরিয়ারে দেওয়া"), done: false },
    { label: t("Delivered", "ডেলিভারি হয়েছে"), done: false },
  ]
  const share = encodeURIComponent(t(`I just ordered from KeenCares - original supplements & skincare with cash on delivery ${process.env.NEXT_PUBLIC_BASE_URL || ""}`, `KeenCares থেকে অর্ডার করলাম - অরিজিনাল সাপ্লিমেন্ট ও স্কিনকেয়ার, ক্যাশ অন ডেলিভারিতে ${process.env.NEXT_PUBLIC_BASE_URL || ""}`))

  const current = steps.findIndex((x) => !x.done)
  const countryCode = order.shipping_address?.country_code || "bd"

  return (
    <div className="small:pb-16" data-testid="order-complete-container" data-private>
      {/* one Purchase per order, even if this page is reloaded; the backend sends the same event with the same id */}
      <Track name="Purchase" value={Number(order.total)} ids={(order.items || []).map((i) => i.product_id || "").filter(Boolean)} id={order.id} once={`kc-purchase-${order.id}`} stats={{ payment: cod ? "cod" : "online", delivery: isInsideDhaka(order.shipping_address?.city || "") ? "inside-dhaka" : "outside-dhaka" }} />
      {/* phones: one calm screen with a single celebratory moment (the check) */}
      <div className="grid gap-7 bg-blk-paper px-4 pb-10 pt-4 dark:bg-transparent small:hidden">
        <div className="flex flex-col items-center px-2 pt-2 text-center">
          <svg viewBox="0 0 52 52" className="h-[84px] w-[84px] motion-safe:animate-kc-pop" aria-hidden>
            <circle cx="26" cy="26" r="25" fill="#00873F" />
            <path d="M15 27l7 7 15-16" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
              className="[stroke-dasharray:40] [stroke-dashoffset:40] motion-safe:animate-[kc-draw_.6s_.35s_ease-out_forwards] motion-reduce:[stroke-dashoffset:0]" />
          </svg>
          <h1 className="mt-4 kc-shout text-[44px] leading-[0.95]">{thanks}</h1>
          <p className="mt-1.5 text-[16px] font-semibold text-blk-ink/70">{orderNo}</p>
          <p className="mt-3 text-[16px] leading-[1.5] text-blk-ink/75">
            {lead}
          </p>
        </div>

        <div className="rounded-2xl bg-white px-4 py-4">
          <p className="text-[16px] font-semibold">{cod ? t("Waiting for your confirmation", "আপনার নিশ্চিত করার অপেক্ষায়") : t("Packing your order", "অর্ডার প্যাক হচ্ছে")}</p>
          <ol className="mt-3 grid grid-cols-4 gap-1.5" aria-label={t("Order progress", "অর্ডারের অবস্থা")}>
            {steps.map((s, i) => (
              <li key={s.label} className="min-w-0">
                <span className={`block h-1.5 rounded-full ${s.done ? "bg-blk-green" : i === current ? "bg-blk-lime" : "bg-blk-ink/10"}`} />
                <span className={`mt-1.5 block text-[12px] leading-tight ${s.done ? "font-semibold" : "text-blk-ink/70"}`}>{s.label}</span>
              </li>
            ))}
          </ol>
          <p className="mt-4 flex gap-2 text-[14px] leading-snug text-blk-ink/70">
            <Icon name="mobile" size={18} className="mt-px shrink-0 text-blk-leaf" />
            <span>{t(<>Track any time with <b className="text-blk-ink">{orderNo}</b> and your number <b className="text-blk-ink">{a?.phone}</b>.</>, <><b className="text-blk-ink">{orderNo}</b> ও আপনার নম্বর <b className="text-blk-ink">{a?.phone}</b> দিয়ে যেকোনো সময় ট্র্যাক করুন।</>)}</span>
          </p>
        </div>

        <ListGroup title={t(`${count} item${count === 1 ? "" : "s"}`, `${count}টি পণ্য`)}>
          {(order.items || []).map((i) => (
            <div key={i.id} className="flex items-center gap-3 px-4 py-3">
              <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-blk-photo">
                {i.thumbnail && <Image src={i.thumbnail} alt="" fill sizes="48px" className="object-contain p-1 mix-blend-multiply" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[16px] leading-snug line-clamp-2">{i.product_title || i.title}</span>
                <span className="mt-0.5 block text-[14px] text-blk-ink/70">{i.quantity} × {money(Number(i.unit_price))}{(i.metadata as any)?.kc_bundle_title ? ` · ${t("Bundle", "কম্বো")}: ${(i.metadata as any).kc_bundle_title}` : ""}</span>
              </span>
            </div>
          ))}
        </ListGroup>

        <ListGroup title={t("Summary", "হিসাব")}>
          <ListRow title={t("Items", "পণ্যের দাম")} value={money(shelfSubtotal(order))} />
          {Number(order.discount_total) > 0 && <ListRow title={t("Discount", "ছাড়")} value={<span className="text-blk-leaf">−{money(Number(order.discount_total))}</span>} />}
          <ListRow title={t("Delivery", "ডেলিভারি")} value={Number(order.shipping_total) ? money(Number(order.shipping_total)) : free} />
          <ListRow title={<b>{payLine}</b>} value={<span className="text-[16px] font-bold text-blk-ink">{money(Number(order.total))}</span>} />
        </ListGroup>

        <ListGroup title={t("Delivery & payment", "ডেলিভারি ও পেমেন্ট")}>
          <ListRow
            title={[a?.first_name, a?.last_name].filter(Boolean).join(" ") || t("Delivering to", "ডেলিভারির ঠিকানা")}
            subtitle={<>{[a?.address_1, a?.address_2, a?.city].filter(Boolean).join(", ")}{a?.phone ? <><br />{a.phone}</> : null}</>}
            icon="pin"
            tint="bg-blk-ink text-white"
          />
          <ListRow title={PAY_LABEL[provider] || provider} subtitle={t("Payment", "পেমেন্ট")} icon={cod ? "cash" : "card"} tint="bg-blk-lime text-blk-ink" />
        </ListGroup>

        <div className="grid gap-3">
          <LocalizedClientLink href={trackHref} className="flex h-[50px] items-center justify-center rounded-[14px] bg-blk-green text-[16px] font-semibold text-white transition-opacity active:opacity-80">{t("Track this order", "অর্ডার ট্র্যাক করুন")}</LocalizedClientLink>
          <LocalizedClientLink href="/store" className="flex h-[50px] items-center justify-center rounded-[14px] bg-white text-[16px] font-semibold text-blk-leaf transition-colors active:bg-blk-paper">{t("Continue shopping", "আরও কেনাকাটা করুন")}</LocalizedClientLink>
        </div>

        <ListGroup>
          <ListRow title={t("Invoice", "ইনভয়েস")} subtitle={t("Print or save as PDF", "প্রিন্ট করুন বা PDF সেভ করুন")} icon="receipt" tint="bg-blk-ink/10 text-blk-ink" href={publicPath(countryCode, `/order/${order.id}/invoice`)} external />
          <ListRow title={t("Share KeenCares on WhatsApp", "WhatsApp এ KeenCares শেয়ার করুন")} icon="share" tint="bg-[#25D366] text-[#fff]" href={`https://wa.me/?text=${share}`} external />
        </ListGroup>
      </div>

      <section className="relative hidden overflow-hidden border-b-2 border-blk-ink bg-blk-green text-white small:block">
        <Confetti />
        <div className="content-container relative flex flex-col items-center py-12 text-center small:py-20">
          <svg viewBox="0 0 52 52" className="h-24 w-24 motion-safe:animate-kc-pop small:h-28 small:w-28" aria-hidden>
            <circle cx="26" cy="26" r="24" fill="#E0FA58" stroke="#0E281A" strokeWidth="2" />
            <path d="M15 27l7 7 15-16" fill="none" stroke="#0E281A" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
              className="[stroke-dasharray:40] [stroke-dashoffset:40] motion-safe:animate-[kc-draw_.6s_.35s_ease-out_forwards] motion-reduce:[stroke-dashoffset:0]" />
          </svg>
          <p className="mt-6 text-[16px] font-bold uppercase tracking-[0.14em] text-blk-lime">{orderNo}</p>
          <h1 className="kc-shout mt-2 text-[56px] small:text-[96px] leading-[0.88]">{thanks}</h1>
          <p className="mt-4 max-w-xl text-[18px] font-medium text-white/90">
            {lead}
          </p>
        </div>
      </section>

      <div className="content-container -mt-8 hidden gap-6 small:grid small:grid-cols-[1.4fr_1fr]">
        <div className="grid gap-6 self-start">
          <div className="relative rounded-[28px] border-2 border-blk-ink bg-white p-6 shadow-[6px_6px_0_rgb(var(--kc-shadow))]">
            <p className="text-[16px] font-black">{t("Where's my order?", "আমার অর্ডার কোথায়?")}</p>
            <ol className="mt-5 grid grid-cols-4 gap-2">
              {steps.map((s, i) => (
                <li key={s.label} className="relative flex flex-col items-center text-center">
                  {i > 0 && <span className={`absolute right-1/2 top-4 h-1 w-full -translate-y-1/2 ${s.done ? "bg-blk-green" : "bg-blk-ink/10"}`} aria-hidden />}
                  <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 border-blk-ink text-[14px] font-black motion-safe:animate-kc-pop ${s.done ? "bg-blk-green text-white" : i === steps.findIndex((x) => !x.done) ? "bg-blk-lime" : "bg-white"}`} style={{ animationDelay: `${300 + i * 150}ms` }}>
                    {s.done ? <Icon name="check" size={16} /> : i + 1}
                  </span>
                  <span className={`mt-2 text-[12px] font-bold leading-tight small:text-[14px] ${s.done ? "" : "text-blk-ink/70"}`}>{s.label}</span>
                </li>
              ))}
            </ol>
            <p className="mt-5 flex gap-2 rounded-2xl bg-blk-paper px-4 py-3 text-[14px]">
              <Icon name="mobile" size={18} className="mt-px shrink-0" />
              <span>{t(<>You can track this order any time with <b>{orderNo}</b> and your phone number <b>{a?.phone}</b> - keep the order number handy.</>, <><b>{orderNo}</b> ও আপনার ফোন নম্বর <b>{a?.phone}</b> দিয়ে যেকোনো সময় এই অর্ডার ট্র্যাক করতে পারবেন - অর্ডার নম্বরটি রাখুন।</>)}</span>
            </p>
          </div>

          <div className="rounded-[28px] border-2 border-blk-ink bg-white p-6">
            <p className="text-[16px] font-black">{t("Items", "পণ্য")}</p>
            <ul className="mt-3 divide-y-2 divide-dashed divide-blk-ink/10">
              {(order.items || []).map((i, n) => (
                <li key={i.id} className="flex items-center gap-3 py-3 motion-safe:animate-kc-fade-up" style={{ animationDelay: `${n * 70}ms` }} data-testid="product-row">
                  <span className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 border-blk-ink bg-blk-photo">
                    {i.thumbnail && <Image src={i.thumbnail} alt="" fill sizes="64px" className="object-contain p-1.5 mix-blend-multiply" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-semibold leading-snug line-clamp-2">{i.product_title || i.title}</span>
                    {(i.metadata as any)?.kc_bundle_title && <span className="mt-0.5 inline-block rounded-full bg-blk-lime px-2 text-[12px] font-black">{t("Bundle", "কম্বো")}: {(i.metadata as any).kc_bundle_title}</span>}
                  </span>
                  <span className="text-right text-[16px]"><span className="text-blk-ink/70">{i.quantity} ×</span> <b>{money(Number(i.unit_price))}</b></span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <aside className="relative grid gap-6 self-start">
          <div className="rounded-[28px] border-2 border-blk-ink bg-white p-6">
            <dl className="grid gap-2 text-[16px]">
              <div className="flex justify-between"><dt className="text-blk-ink/70">{t("Items", "পণ্যের দাম")}</dt><dd className="font-bold">{money(shelfSubtotal(order))}</dd></div>
              {Number(order.discount_total) > 0 && <div className="flex justify-between text-blk-leaf"><dt>{t("Discount", "ছাড়")}</dt><dd className="font-bold">−{money(Number(order.discount_total))}</dd></div>}
              <div className="flex justify-between"><dt className="text-blk-ink/70">{t("Delivery", "ডেলিভারি")}</dt><dd className="font-bold">{Number(order.shipping_total) ? money(Number(order.shipping_total)) : free}</dd></div>
              <div className="mt-1 flex items-baseline justify-between border-t-2 border-blk-ink pt-3"><dt className="text-[16px] font-black">{payLine}</dt><dd className="kc-shout text-[36px] leading-none">{money(Number(order.total))}</dd></div>
            </dl>
          </div>
          <div className="rounded-[28px] border-2 border-blk-ink bg-blk-paper p-6 text-[16px]">
            <p className="font-black">{t("Delivering to", "ডেলিভারির ঠিকানা")}</p>
            <p className="mt-1">{[a?.first_name, a?.last_name].filter(Boolean).join(" ")}</p>
            <p className="text-blk-ink/70">{[a?.address_1, a?.address_2, a?.city].filter(Boolean).join(", ")}</p>
            <p className="text-blk-ink/70">{a?.phone}</p>
            <p className="mt-3 font-black">{t("Payment", "পেমেন্ট")}</p>
            <p className="text-blk-ink/70">{PAY_LABEL[provider] || provider}</p>
          </div>
          <div className="grid gap-3">
            <LocalizedClientLink href={trackHref} className="flex h-14 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime text-[16px] font-black shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-transform hover:-translate-y-0.5">{t("Track this order", "অর্ডার ট্র্যাক করুন")}</LocalizedClientLink>
            <LocalizedClientLink href="/store" className="flex h-14 items-center justify-center rounded-full border-2 border-blk-ink bg-white text-[16px] font-bold">{t("Continue shopping", "আরও কেনাকাটা করুন")}</LocalizedClientLink>
            <a href={`/${order.shipping_address?.country_code || "bd"}/order/${order.id}/invoice`} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-full border-2 border-blk-ink/20 text-[16px] font-bold hover:border-blk-ink"><Icon name="receipt" size={18} className="shrink-0" />{t("Invoice (print / save as PDF)", "ইনভয়েস (প্রিন্ট / PDF সেভ)")}</a>
            <a href={`https://wa.me/?text=${share}`} target="_blank" rel="noreferrer" className="flex h-12 items-center justify-center gap-2 rounded-full text-[16px] font-bold text-blk-ink/70 hover:text-blk-leaf">{t("Share KeenCares on WhatsApp", "WhatsApp এ KeenCares শেয়ার করুন")}</a>
          </div>
        </aside>
      </div>
      {/* the page used to end here: something to look at next, not the products just bought */}
      <div className="content-container pb-12 pt-4 small:pb-20 small:pt-10">
        <Suggestions title={t("Anything else you need?", "আর কিছু লাগবে?")} exclude={(order.items || []).map((i) => i.product_id || "").filter(Boolean)} />
      </div>
    </div>
  )
}

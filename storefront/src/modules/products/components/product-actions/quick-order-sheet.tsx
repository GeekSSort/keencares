"use client"

import { stat } from "@lib/util/stats"
import { placeQuickOrder } from "@lib/data/quick-order"
import { useLang, useT } from "@lib/i18n/client"
import { deliveryFor } from "@lib/util/ad-page"
import { DIVISIONS, INSIDE_DHAKA, detectDistricts, divisionOf, isInsideDhaka, normalizeBdPhone, placeLabel } from "@lib/util/bd-districts"
import { dhakaAreaIn } from "@lib/util/dhaka-areas"
import type { DeliveryRules } from "@lib/util/delivery"
import { convertToLocale } from "@lib/util/money"
import { Icon } from "@modules/common/icons/kc-icons"
import { track } from "@lib/tracking/track"
import { CURRENCY, itemsValue, type Item } from "@lib/tracking/events"
import { adMatch } from "@lib/tracking/match"
import Sheet from "@modules/mobile/sheet"
import { useParams, useRouter } from "next/navigation"
import { useEffect, useRef, useState, useTransition } from "react"

/** the same key the checkout keeps a guest's details under, so either form fills the other next time */
const SAVED = "kc_checkout"
type Field = "phone" | "name" | "area" | "district" | "address"
const ORDER: Field[] = ["phone", "name", "area", "district", "address"]

/**
 * Buy now on a phone: the whole order in one sheet over the product page (the product and how many, mobile number, name, area, district,
 * address, the delivery charge and total, one button), cash on delivery. Two screens to an order instead of three: no bag, no checkout page.
 * The order is placed on a cart of its own (`placeQuickOrder`), so the bag is left as it is. A Dhaka neighbourhood typed in the area picks
 * Dhaka City by itself. bKash, card and promo codes are one tap away on the full checkout (`onFullCheckout`, the old Buy now).
 */
export default function QuickOrderSheet({
  open,
  onClose,
  title,
  thumbnail,
  variantLabel,
  productId,
  variantId,
  trackItem,
  qty,
  setQty,
  max,
  unit,
  currency,
  rules,
  onFullCheckout,
}: {
  open: boolean
  onClose: () => void
  title: string
  thumbnail?: string | null
  variantLabel?: string | null
  productId: string
  variantId: string
  /** the product as analytics names it (lib/tracking/item.ts) */
  trackItem?: Item | null
  qty: number
  setQty: (n: number) => void
  max: number
  unit: number
  currency: string
  rules: DeliveryRules
  onFullCheckout: () => void
}) {
  const t = useT()
  const lang = useLang()
  const router = useRouter()
  const { countryCode } = useParams() as { countryCode: string }
  const [f, setF] = useState<Record<Field, string>>({ phone: "", name: "", area: "", district: "", address: "" })
  const [error, setError] = useState<{ text: string; field?: string } | null>(null)
  const [autoFrom, setAutoFrom] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const [leaving, setLeaving] = useState(false)
  // the item at the quantity the sheet shows (unit price from the page, the same the order is charged)
  const sheetItem = (): Item | null => (trackItem ? { ...trackItem, item_id: variantId, price: unit, quantity: qty } : { item_id: variantId, item_group_id: productId, item_name: title, price: unit, quantity: qty })
  const filled = useRef(false)

  // a returning guest's details from this device (the checkout keeps them too)
  // begin_checkout each time the sheet opens; a tick later and called off on unmount, so React's development double run sends it once
  useEffect(() => {
    if (!open) return
    const t = setTimeout(() => {
      const item = sheetItem()
      if (item) track("begin_checkout", { checkout_type: "buy_now", ecommerce: { currency: CURRENCY, value: itemsValue([item]), items: [item] } })
    }, 0)
    return () => clearTimeout(t)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!open) return
    if (filled.current) return
    filled.current = true
    try {
      const s = JSON.parse(localStorage.getItem(SAVED) || "null")
      if (s) setF((x) => ({ phone: s.phone || x.phone, name: s.name || x.name, area: s.area || x.area, district: s.district || x.district, address: s.address || x.address }))
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  // the area (or address) names one district, or a Dhaka city neighbourhood: choose it, the charge follows (only while none is chosen)
  const mentioned = detectDistricts(`${f.area} ${f.address}`)
  const dhakaArea = mentioned.length ? null : dhakaAreaIn(f.area) || dhakaAreaIn(f.address)
  useEffect(() => {
    if (f.district) return
    if (mentioned.length === 1) setF((x) => ({ ...x, district: mentioned[0] }))
    else if (dhakaArea) {
      setF((x) => ({ ...x, district: INSIDE_DHAKA }))
      setAutoFrom(dhakaArea)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mentioned.join("|"), dhakaArea, f.district])

  const subtotal = unit * qty
  const fee = deliveryFor(f.district, subtotal, rules, isInsideDhaka)
  const money = (n: number) => convertToLocale({ amount: n, currency_code: currency })
  const set = (k: Field, v: string) => {
    if (k === "district") setAutoFrom(null)
    setF((x) => ({ ...x, [k]: v }))
    if (error?.field === k) setError(null)
  }

  // the keyboard's "Next" key moves along the boxes; only the button orders
  const onEnter = (e: React.KeyboardEvent<HTMLFormElement>) => {
    const el = e.target as HTMLElement
    if (e.key !== "Enter" || el.tagName !== "INPUT" || e.nativeEvent.isComposing) return
    e.preventDefault()
    const at = ORDER.indexOf(el.id.replace("qo-", "") as Field)
    const next = ORDER.slice(at + 1).filter((k) => !(k === "district" && f.district)).map((k) => document.getElementById(`qo-${k}`)).find(Boolean)
    if (next) next.focus()
    else el.blur()
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    const bad: [Field, string] | null = !normalizeBdPhone(f.phone)
      ? ["phone", t("11-digit mobile number, e.g. 01712345678", "11 সংখ্যার মোবাইল নম্বর, যেমন 01712345678")]
      : f.name.trim().length < 2
        ? ["name", t("Your name, please", "আপনার নাম লিখুন")]
        : !f.district
          ? ["district", t("Choose your district", "জেলা বেছে নিন")]
          : f.address.trim().length < 5
            ? ["address", t("House, road and area", "বাসা, রোড ও এলাকা লিখুন")]
            : null
    if (bad) {
      stat("checkout-error", { field: bad[0], where: "quick-order" })
      setError({ field: bad[0], text: bad[1] })
      document.getElementById(`qo-${bad[0]}`)?.focus()
      return
    }
    const who = adMatch({ phone: f.phone, name: f.name, district: f.district, division: divisionOf(f.district) })
    const it = sheetItem()
    if (it) track("add_payment_info", { payment_type: "cod", ecommerce: { currency: CURRENCY, value: itemsValue([it]), items: [it] }, user_data: who })
    try {
      localStorage.setItem(SAVED, JSON.stringify({ ...JSON.parse(localStorage.getItem(SAVED) || "{}"), ...f }))
    } catch {}
    start(async () => {
      const r = await placeQuickOrder({ variantId, qty, ...f, countryCode }).catch(() => ({
        ok: false as const,
        error: t(
          "We could not confirm your order because the connection dropped. Before you order again, check for our confirmation SMS or look it up under Track order, so you do not order twice.",
          "ইন্টারনেট চলে যাওয়ায় অর্ডারটি নিশ্চিত হয়নি। আবার অর্ডার করার আগে কনফার্মেশন এসএমএস দেখুন বা অর্ডার ট্র্যাক করুন, যাতে দুইবার অর্ডার না হয়।"
        ),
        field: undefined,
      }))
      if (!r.ok) {
        setError({ text: r.error, field: r.field })
        if (r.field) document.getElementById(`qo-${r.field}`)?.focus()
        return
      }
      setLeaving(true)
      router.push(r.redirect)
    })
  }

  const box = (k: Field) =>
    `mt-1 h-12 w-full rounded-xl border-2 bg-white px-4 text-[16px] outline-none transition-shadow focus:border-blk-green focus:shadow-[0_0_0_3px_rgba(0,135,63,0.18)] ${error?.field === k ? "!border-red-600" : "border-blk-ink/25"}`
  const label = "text-[14px] font-semibold text-blk-ink/70"
  const busy = pending || leaving
  const total = subtotal + (fee ?? 0)

  return (
    <Sheet
      open={open}
      onClose={() => { if (!busy) onClose() }}
      title={t("Order now", "এখনই অর্ডার করুন")}
      typing
      footer={
        <button
          type="submit"
          form="quick-order"
          disabled={busy}
          className="flex h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-blk-green text-[16px] font-bold text-white transition-transform active:scale-[0.98] disabled:opacity-80"
          data-testid="quick-order-submit"
        >
          {busy ? (
            <>
              <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-[3px] border-white/40 border-t-white" />
              {t("Placing your order…", "অর্ডার হচ্ছে…")}
            </>
          ) : (
            <>{t("Place order", "অর্ডার করুন")} · <span className="tabular-nums">{money(total)}</span>{fee === null && <span className="text-[12px] font-semibold opacity-80">{t("+ delivery", "+ ডেলিভারি")}</span>}</>
          )}
        </button>
      }
    >
      <form id="quick-order" onSubmit={submit} onKeyDown={onEnter} noValidate className="grid gap-3 pb-2" data-testid="quick-order-sheet">
        <div className="flex items-center gap-3 rounded-2xl bg-blk-paper p-2.5">
          <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-blk-photo">
            {thumbnail && <img src={thumbnail} alt="" className="h-full w-full object-contain p-1 mix-blend-multiply" />}
          </div>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-[14px] font-semibold leading-snug">{title}</p>
            {variantLabel && <p className="text-[12px] text-blk-ink/70">{variantLabel}</p>}
            <p className="text-[14px] font-bold tabular-nums">{money(subtotal)}</p>
          </div>
          <div className="flex shrink-0 items-center rounded-full bg-white" role="group" aria-label={t("Quantity", "পরিমাণ")}>
            <button type="button" onClick={() => setQty(Math.max(1, qty - 1))} disabled={qty <= 1 || busy} aria-label={t("One less", "একটি কম")} className="flex h-11 w-10 items-center justify-center disabled:opacity-40"><Icon name="minus" size={16} /></button>
            <span className="min-w-[1.5rem] text-center text-[16px] font-bold tabular-nums" aria-live="polite">{qty}</span>
            <button type="button" onClick={() => setQty(Math.min(max, qty + 1))} disabled={qty >= max || busy} aria-label={t("One more", "আরও একটি")} className="flex h-11 w-10 items-center justify-center disabled:opacity-40"><Icon name="plus" size={16} /></button>
          </div>
        </div>

        <div>
          <label htmlFor="qo-phone" className={label}>{t("Mobile number", "মোবাইল নম্বর")}</label>
          <input id="qo-phone" type="tel" inputMode="tel" autoComplete="tel" enterKeyHint="next" placeholder="01XXXXXXXXX" value={f.phone} onChange={(e) => set("phone", e.target.value)} className={box("phone")} data-testid="quick-order-phone" />
        </div>
        <div>
          <label htmlFor="qo-name" className={label}>{t("Full name", "পুরো নাম")}</label>
          <input id="qo-name" autoComplete="name" autoCapitalize="words" enterKeyHint="next" value={f.name} onChange={(e) => set("name", e.target.value)} className={box("name")} data-testid="quick-order-name" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="qo-area" className={label}>{t("Area / Thana", "এলাকা / থানা")}</label>
            <input id="qo-area" autoComplete="address-level3" enterKeyHint="next" placeholder={t("e.g. Dhanmondi", "যেমন ধানমন্ডি")} value={f.area} onChange={(e) => set("area", e.target.value)} className={box("area")} data-testid="quick-order-area" />
          </div>
          <div>
            <label htmlFor="qo-district" className={label}>{t("District", "জেলা")}</label>
            <select id="qo-district" value={f.district} onChange={(e) => set("district", e.target.value)} className={`${box("district")} appearance-none pr-2 ${f.district ? "" : "text-blk-ink/70"}`} data-testid="quick-order-district">
              <option value="">{t("Select", "বাছুন")}</option>
              <optgroup label={t("Inside Dhaka", "ঢাকার ভিতরে")}>
                <option value={INSIDE_DHAKA}>{placeLabel(INSIDE_DHAKA, lang)}</option>
              </optgroup>
              {DIVISIONS.map((d) => (
                <optgroup key={d.division} label={t(`${d.division} division`, `${placeLabel(d.division, lang)} বিভাগ`)}>
                  {d.districts.map((x) => <option key={x} value={x}>{placeLabel(x, lang)}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          {autoFrom && f.district === INSIDE_DHAKA && (
            <p className="col-span-2 -mt-1 flex items-center gap-1.5 text-[14px] text-blk-ink/80" data-testid="quick-order-district-auto">
              <Icon name="pin" size={16} className="shrink-0 text-blk-leaf" />
              {t(`Dhaka City chosen from “${autoFrom}”. Wrong? Change the district.`, `“${autoFrom}” দেখে ঢাকা সিটি বেছে নেওয়া হলো। ভুল হলে জেলা বদলান।`)}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="qo-address" className={label}>{t("Full address", "পুরো ঠিকানা")}</label>
          <textarea id="qo-address" rows={2} autoComplete="street-address" placeholder={t("House, road, block, floor, nearby landmark", "বাসা, রোড, ব্লক, ফ্লোর, কাছের পরিচিত জায়গা")} value={f.address} onChange={(e) => set("address", e.target.value)} className={`${box("address")} h-auto min-h-[76px] py-3`} data-testid="quick-order-address" />
        </div>

        <div className="rounded-2xl bg-blk-sage p-3.5 text-[14px]" data-testid="quick-order-summary">
          <div className="flex justify-between gap-3"><span>{t("Products", "পণ্য")}</span><span className="font-semibold tabular-nums">{money(subtotal)}</span></div>
          <div className="mt-1 flex justify-between gap-3">
            <span>{f.district ? (isInsideDhaka(f.district) ? t("Delivery, inside Dhaka", "ডেলিভারি, ঢাকার ভিতরে") : t("Delivery, outside Dhaka", "ডেলিভারি, ঢাকার বাইরে")) : t("Delivery", "ডেলিভারি")}</span>
            <span className="font-semibold tabular-nums">{fee === null ? <span className="font-normal text-blk-ink/70">{t("choose district", "জেলা বাছুন")}</span> : fee === 0 ? t("Free", "ফ্রি") : money(fee)}</span>
          </div>
          <div className="mt-2 flex justify-between gap-3 border-t border-blk-ink/10 pt-2 text-[16px] font-bold"><span>{t("Total", "মোট")}</span><span className="tabular-nums" data-testid="quick-order-total">{money(total)}</span></div>
          <p className="mt-2 flex items-center gap-1.5 text-blk-ink/75"><Icon name="cash" size={16} className="shrink-0 text-blk-leaf" />{t("Cash on delivery: open the parcel, then pay", "ক্যাশ অন ডেলিভারি: পার্সেল খুলে দেখে টাকা দিন")}</p>
        </div>

        {error && <p role="alert" className="rounded-xl bg-red-100 p-3 text-[14px] font-semibold text-red-800 kc-light" data-testid="quick-order-error">{error.text}</p>}

        <button type="button" onClick={onFullCheckout} disabled={busy} className="min-h-[44px] text-[14px] font-semibold text-blk-leaf underline underline-offset-4">
          {t("Pay by bKash or card, or use a promo code", "বিকাশ / কার্ডে পেমেন্ট বা প্রোমো কোড দিতে চান?")}
        </button>
      </form>
    </Sheet>
  )
}

"use client"

import { placeAdOrder, saveAdLead } from "@lib/data/ad-pages"
import { AD_MAX_QTY, bnDigits, deliveryFor, packLine, taka } from "@lib/util/ad-page"
import { DIVISIONS, INSIDE_DHAKA, divisionOf, isInsideDhaka, normalizeBdPhone, placeLabel } from "@lib/util/bd-districts"
import { Icon } from "@modules/common/icons/kc-icons"
import { AFFILIATION, CURRENCY, purchaseEventId, round2, transactionId, type Item } from "@lib/tracking/events"
import { adMatch } from "@lib/tracking/match"
import { track, trackPurchase } from "@lib/tracking/track"
import { useEffect, useRef, useState, useTransition } from "react"

type Pack = { qty: number; label: string | null; total: number; was: number | null; save: number }
type Props = {
  handle: string; lang: "bn" | "en"; title: string; thumbnail: string | null; productId: string; packs: Pack[]
  /** the normal price of one piece and the crossed-out one: the price of a count that is not one of the packs */
  unit: number; original: number
  rules: { insideFee: number; outsideFee: number; freeOver: number }; shopPhone: string; shopPhoneDisplay: string
  /** the product as the ad events describe it (lib/tracking/item.ts) */
  item: Item | null
}
type Field = "name" | "phone" | "district" | "area" | "address" | "note"
// a phone keyboard's "Next" key is an Enter press, which would send the form: it moves to the next box instead (only the button orders)
const FIELDS: Field[] = ["name", "phone", "district", "area", "address"]
function onEnter(e: React.KeyboardEvent<HTMLFormElement>) {
  const el = e.target as HTMLElement
  if (e.key !== "Enter" || el.tagName !== "INPUT") return
  e.preventDefault()
  const at = FIELDS.indexOf(el.id.replace("ad-", "") as Field)
  const next = FIELDS.slice(at + 1).map((k) => document.getElementById(`ad-${k}`)).find(Boolean)
  if (next) next.focus()
  else el.blur()
}

/**
 * The ad page's order form: choose a pack, name, mobile number, district, area, address, and one button. The total follows the pack and the
 * district. Once the mobile number is valid, what has been typed is kept (the form says so) so staff can call if no order follows.
 */
export default function AdOrderForm(p: Props) {
  const t = (en: string, bn: string) => (p.lang === "bn" ? bn : en)
  const [qty, setQty] = useState(p.packs.find((x) => x.label)?.qty ?? p.packs[0].qty)
  const [f, setF] = useState<Record<Field, string>>({ name: "", phone: "", district: "", area: "", address: "", note: "" })
  const [error, setError] = useState<{ text: string; field?: string } | null>(null)
  const [duplicate, setDuplicate] = useState<number | null>(null)
  const [done, setDone] = useState<{ no: number; total: number } | null>(null)
  const [pending, start] = useTransition()
  const started = useRef(false)
  const doneRef = useRef<HTMLDivElement>(null)

  // "more": a count above the biggest pack, chosen with − / +, at the normal price (the server prices it the same way: orderPack)
  const biggest = Math.max(...p.packs.map((x) => x.qty))
  const single = p.packs.length === 1
  const moreMin = single ? 1 : Math.min(biggest + 1, AD_MAX_QTY)
  const [more, setMore] = useState(single ? p.packs[0].qty : moreMin)
  const pack: Pack = p.packs.find((x) => x.qty === qty) ?? { qty, label: null, ...packLine({ qty, price: null, label: null }, p.unit, p.original) }
  const pickMore = (n: number) => { const v = Math.min(AD_MAX_QTY, Math.max(moreMin, n)); setMore(v); setQty(v) }
  const fee = deliveryFor(f.district, pack.total, p.rules, isInsideDhaka)
  const total = pack.total + (fee ?? 0)
  const phoneOk = !!normalizeBdPhone(f.phone)

  // keep what was typed, a moment after typing stops, once the number is a real one
  useEffect(() => {
    if (!phoneOk || done) return
    const id = setTimeout(() => saveAdLead(p.handle, { phone: f.phone, name: f.name, district: f.district, address: [f.address, f.area].filter(Boolean).join(", "), qty }), 1500)
    return () => clearTimeout(id)
  }, [phoneOk, f.phone, f.name, f.district, f.address, f.area, qty, done, p.handle])

  const set = (k: Field, v: string) => { setF((x) => ({ ...x, [k]: v })); if (error?.field === k) setError(null) }
  // the pack as event items: one line of qty pieces at the pack's price per piece
  const ecom = () => ({ currency: CURRENCY, value: round2(pack.total), items: p.item ? [{ ...p.item, quantity: pack.qty, price: round2(pack.total / pack.qty) }] : [] })
  const begin = () => { if (!started.current) { started.current = true; track("begin_checkout", { checkout_type: "ad_page", ecommerce: ecom() }) } }

  const submit = (again = false) => {
    setError(null)
    start(async () => {
      const r = await placeAdOrder({ handle: p.handle, qty, ...f, again, lang: p.lang }).catch(() => ({ ok: false as const, error: t("The connection dropped. Before ordering again, wait for our call or call us: the order may have gone through.", "সংযোগ বিচ্ছিন্ন হয়েছে। আবার অর্ডার করার আগে আমাদের ফোনের অপেক্ষা করুন বা ফোন করুন: অর্ডারটি হয়ে থাকতে পারে।") }))
      if (r.ok) {
        setDuplicate(null)
        setDone({ no: r.order.display_id, total: r.order.total })
        const shipping = round2(fee ?? 0)
        trackPurchase({
          orderId: r.order.id,
          eventId: purchaseEventId(r.order.display_id),
          payload: {
            ecommerce: { ...ecom(), value: round2(Math.max(0, r.order.total - shipping)), transaction_id: transactionId(r.order.display_id), affiliation: AFFILIATION, tax: 0, shipping, payment_type: "cod", shipping_tier: shipping === 0 ? "free" : isInsideDhaka(f.district) ? "inside_dhaka" : "outside_dhaka" },
            user_data: adMatch({ phone: f.phone, name: f.name, district: f.district, division: divisionOf(f.district) }),
          },
        })
        requestAnimationFrame(() => doneRef.current?.scrollIntoView({ behavior: "smooth", block: "center" }))
        return
      }
      if ("duplicate" in r && r.duplicate) { setDuplicate(r.duplicate); return }
      setError({ text: r.error, field: "field" in r ? r.field : undefined })
      if ("field" in r && r.field) document.getElementById(`ad-${r.field}`)?.focus()
    })
  }

  if (done) {
    return (
      <div ref={doneRef} className="mt-5 rounded-2xl bg-[#ECF3E1] p-6 text-center" role="status" data-testid="ad-order-done">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#00873F] text-white motion-safe:animate-kc-pop"><Icon name="check" size={34} /></span>
        <p className="mt-4 text-[24px] font-bold">{t("Thank you! Your order is placed.", "ধন্যবাদ! আপনার অর্ডার হয়েছে।")}</p>
        <p className="mt-1 text-[16px]">{t("Order number", "অর্ডার নম্বর")} <span className="font-bold">#{done.no}</span> · {taka(done.total)}</p>
        <ol className="mx-auto mt-5 max-w-[420px] space-y-2 text-left text-[15px]">
          <li className="flex gap-2"><span className="font-bold text-[#00873F]">1.</span>{t("We will call you soon to confirm the order.", "অর্ডার নিশ্চিত করতে আমরা শিগগির আপনাকে ফোন করব।")}</li>
          <li className="flex gap-2"><span className="font-bold text-[#00873F]">2.</span>{t("The courier brings it to your address.", "কুরিয়ার আপনার ঠিকানায় পৌঁছে দেবে।")}</li>
          <li className="flex gap-2"><span className="font-bold text-[#00873F]">3.</span>{t("Check the parcel, then pay the rider in cash.", "পার্সেল দেখে রাইডারকে নগদ টাকা দিন।")}</li>
        </ol>
        <a href={`tel:${p.shopPhone}`} className="mt-5 inline-flex h-11 items-center gap-2 rounded-full border border-[#0E281A]/20 bg-white px-5 font-semibold"><Icon name="phone" size={16} />{t("Questions? Call", "কোনো প্রশ্ন? ফোন করুন")} {p.shopPhoneDisplay}</a>
      </div>
    )
  }

  const box = (k: Field) => `h-14 w-full rounded-2xl border bg-white px-4 text-[17px] outline-none transition-shadow focus:border-[#00873F] focus:ring-4 focus:ring-[#00873F]/15 ${error?.field === k ? "border-red-500" : "border-[#0E281A]/20"}`
  const label = "mb-1.5 block text-[15px] font-semibold"

  return (
    <form className="mt-5 space-y-5" noValidate onFocus={begin} onKeyDown={onEnter} onSubmit={(e) => { e.preventDefault(); submit() }} data-testid="ad-order-form">
      {single ? (
        <div>
          <p className={label} id="ad-qty-label">{t("How many?", "কয়টি নেবেন?")}</p>
          <Counter value={more} min={1} max={AD_MAX_QTY} onChange={pickMore} t={t} bn={p.lang === "bn"} labelledBy="ad-qty-label" />
        </div>
      ) : (
        <fieldset>
          <legend className={label}>{t("How many?", "কয়টি নেবেন?")}</legend>
          <div className="grid gap-2">
            {p.packs.map((x) => (
              <label key={x.qty} className={`relative flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-4 transition-colors ${x.qty === qty ? "border-[#00873F] bg-[#00873F]/5" : "border-[#0E281A]/15 bg-white"}`}>
                <input type="radio" name="pack" value={x.qty} checked={x.qty === qty} onChange={() => setQty(x.qty)} className="h-5 w-5 accent-[#00873F]" />
                <span className="flex-1">
                  <span className="block text-[17px] font-bold">{t(`${x.qty} piece${x.qty > 1 ? "s" : ""}`, `${bnDigits(String(x.qty))} পিস`)}</span>
                  {x.save > 0 && <span className="text-[14px] font-semibold text-[#00873F]">{t(`Save ${taka(x.save)}`, `${taka(x.save)} সাশ্রয়`)}</span>}
                </span>
                <span className="text-right">
                  <span className="block text-[18px] font-bold">{taka(x.total)}</span>
                  {x.was && <s className="text-[14px] text-[#0E281A]/50">{taka(x.was)}</s>}
                </span>
                {x.label && <span className="absolute -top-2.5 right-4 rounded-full bg-[#E0FA58] px-2.5 py-0.5 text-[12px] font-bold">{x.label}</span>}
              </label>
            ))}
            {moreMin > biggest && (
              <div className={`flex flex-wrap items-center gap-3 rounded-2xl border-2 p-4 transition-colors ${qty > biggest ? "border-[#00873F] bg-[#00873F]/5" : "border-[#0E281A]/15 bg-white"}`} data-testid="ad-more">
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
                  <input type="radio" name="pack" value="more" checked={qty > biggest} onChange={() => setQty(more)} className="h-5 w-5 accent-[#00873F]" />
                  <span className="min-w-0">
                    <span className="block text-[17px] font-bold">{t("Want more?", "আরও বেশি নিতে চান?")}</span>
                    <span className="text-[14px] text-[#0E281A]/70">{t(`${taka(p.unit)} each`, `প্রতি পিস ${taka(p.unit)}`)}</span>
                  </span>
                </label>
                <Counter value={more} min={moreMin} max={AD_MAX_QTY} onChange={(n) => pickMore(n)} t={t} bn={p.lang === "bn"} />
              </div>
            )}
          </div>
        </fieldset>
      )}

      <div>
        <label htmlFor="ad-name" className={label}>{t("Your name", "আপনার নাম")}</label>
        <input id="ad-name" autoComplete="name" className={box("name")} value={f.name} onChange={(e) => set("name", e.target.value)} placeholder={t("e.g. Rahim Uddin", "যেমন: রহিম উদ্দিন")} enterKeyHint="next" />
      </div>
      <div>
        <label htmlFor="ad-phone" className={label}>{t("Mobile number", "মোবাইল নম্বর")}</label>
        <input id="ad-phone" type="tel" inputMode="tel" autoComplete="tel" className={box("phone")} value={f.phone} onChange={(e) => set("phone", e.target.value)} placeholder="01XXXXXXXXX" enterKeyHint="next" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="ad-district" className={label}>{t("District", "জেলা")}</label>
          <select id="ad-district" className={`${box("district")} appearance-none bg-[length:16px] bg-[right_14px_center] bg-no-repeat pr-9`} style={{ backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%230E281A' stroke-width='2.5'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E\")" }} value={f.district} onChange={(e) => set("district", e.target.value)}>
            <option value="">{t("Choose", "বাছুন")}</option>
            <option value={INSIDE_DHAKA}>{placeLabel(INSIDE_DHAKA, p.lang)}</option>
            {DIVISIONS.map((d) => (
              <optgroup key={d.division} label={placeLabel(d.division, p.lang)}>
                {d.districts.map((x) => <option key={x} value={x}>{placeLabel(x, p.lang)}</option>)}
              </optgroup>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="ad-area" className={label}>{t("Area / Thana", "এলাকা / থানা")}</label>
          <input id="ad-area" className={box("area")} value={f.area} onChange={(e) => set("area", e.target.value)} placeholder={t("e.g. Mirpur", "যেমন: মিরপুর")} enterKeyHint="next" />
        </div>
      </div>
      <div>
        <label htmlFor="ad-address" className={label}>{t("Full address", "পুরো ঠিকানা")}</label>
        <textarea id="ad-address" rows={2} autoComplete="street-address" className={`${box("address")} h-auto py-3`} value={f.address} onChange={(e) => set("address", e.target.value)} placeholder={t("House, road, area", "বাসা, রোড, এলাকা")} />
      </div>

      <div className="rounded-2xl bg-[#F3F6F1] p-4 text-[16px]" data-testid="ad-order-summary">
        <div className="flex justify-between gap-3"><span className="min-w-0 truncate">{p.title} × {t(String(pack.qty), bnDigits(String(pack.qty)))}</span><span className="shrink-0 font-semibold">{taka(pack.total)}</span></div>
        <div className="mt-1.5 flex justify-between gap-3"><span>{t("Delivery", "ডেলিভারি চার্জ")}</span><span className="font-semibold">{fee === null ? <span className="text-[#0E281A]/60">{t("choose district", "জেলা বাছুন")}</span> : fee === 0 ? t("Free", "ফ্রি") : taka(fee)}</span></div>
        <div className="mt-2 flex justify-between gap-3 border-t border-[#0E281A]/10 pt-2 text-[19px] font-bold"><span>{t("Total", "মোট")}</span><span data-testid="ad-order-total">{taka(total)}</span></div>
        <p className="mt-2 flex items-center gap-1.5 text-[14px] text-[#0E281A]/75"><Icon name="cash" size={16} className="text-[#00873F]" />{t("Cash on delivery: pay when the parcel arrives", "ক্যাশ অন ডেলিভারি: পার্সেল হাতে পেয়ে টাকা দিন")}</p>
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-100 p-3 text-[15px] font-medium text-red-900" data-testid="ad-order-error">{error.text}</p>}
      {duplicate !== null && (
        <div role="alert" className="rounded-xl bg-amber-100 p-4 text-[15px] kc-light" data-testid="ad-order-duplicate">
          <p className="font-semibold">{duplicate > 0 ? t(`You already ordered this today (order #${duplicate}).`, `আপনি আজ এটি একবার অর্ডার করেছেন (অর্ডার #${duplicate})।`) : t("You already ordered this today.", "আপনি আজ এটি একবার অর্ডার করেছেন।")}</p>
          <p className="mt-1">{t("We will call you about it. Do you want a second parcel as well?", "আমরা এ বিষয়ে আপনাকে ফোন করব। আরও একটি পার্সেল চান?")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => submit(true)} disabled={pending} className="h-11 rounded-full bg-[#0E281A] px-5 font-semibold text-white">{t("Yes, order again", "হ্যাঁ, আবার অর্ডার করুন")}</button>
            <button type="button" onClick={() => setDuplicate(null)} className="h-11 rounded-full border border-[#0E281A]/20 bg-white px-5 font-semibold">{t("No, one is enough", "না, একটিই যথেষ্ট")}</button>
          </div>
        </div>
      )}

      <button type="submit" disabled={pending} className="flex h-16 w-full items-center justify-center gap-2 rounded-full bg-[#00873F] text-[19px] font-bold text-white shadow-[0_8px_24px_rgba(0,135,63,0.35)] transition-transform active:scale-[0.98] disabled:opacity-70" data-testid="ad-order-button">
        {pending ? t("Placing your order…", "অর্ডার হচ্ছে…") : <><Icon name="lock" size={18} />{t("Confirm order", "অর্ডার কনফার্ম করুন")} · {taka(total)}</>}
      </button>
      <p className="text-center text-[13px] leading-relaxed text-[#0E281A]/60">{t("Once you type your number we keep what you typed, so we can call if the order does not go through.", "নম্বর লিখলে আপনার দেওয়া তথ্য আমরা রাখি, যাতে অর্ডারে সমস্যা হলে ফোন করতে পারি।")}</p>
    </form>
  )
}

/** − n + for a count: 44px buttons, Bangla digits on a Bangla page, the number read out when it changes. */
function Counter({ value, min, max, onChange, t, bn, labelledBy }: { value: number; min: number; max: number; onChange: (n: number) => void; t: (en: string, bn: string) => string; bn: boolean; labelledBy?: string }) {
  const btn = "flex h-11 w-11 items-center justify-center rounded-full border border-[#0E281A]/20 bg-white text-[#0E281A] transition-colors hover:bg-[#F3F6F1] disabled:opacity-40"
  return (
    <div className="flex items-center gap-2" role="group" aria-labelledby={labelledBy} aria-label={labelledBy ? undefined : t("Number of pieces", "পিসের সংখ্যা")} data-testid="ad-counter">
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={value <= min} aria-label={t("One less", "একটি কম")}><Icon name="minus" size={18} /></button>
      <span className="min-w-[4.5rem] text-center text-[18px] font-bold" aria-live="polite" data-testid="ad-counter-value">{bn ? `${bnDigits(String(value))} পিস` : `${value} piece${value > 1 ? "s" : ""}`}</span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={value >= max} aria-label={t("One more", "আরও একটি")}><Icon name="plus" size={18} /></button>
    </div>
  )
}

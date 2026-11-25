"use client"

import { onlinePaymentsLabel } from "@lib/util/payment-label"
import { chooseDelivery, placeKcOrder } from "@lib/data/checkout"
import { DIVISIONS, INSIDE_DHAKA, detectDistricts, isInsideDhaka, normalizeBdPhone, placeLabel } from "@lib/util/bd-districts"
import { convertToLocale } from "@lib/util/money"
import { SITE } from "@lib/site"
import { arrival } from "@lib/util/arrival"
import { shelfSubtotal } from "@lib/util/tax"
import type { T } from "@lib/i18n"
import { useLang, useT } from "@lib/i18n/client"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, type IconName } from "@modules/common/icons/kc-icons"
import Sheet from "@modules/mobile/sheet"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState, useTransition } from "react"

type Option = HttpTypes.StoreCartShippingOption
type Provider = { id: string }

const payMethods = (t: T): Record<string, { title: string; short: string; sub: string; icon: IconName; colour: string; cta: string }> => ({
  pp_system_default: { title: t("Cash on Delivery", "ক্যাশ অন ডেলিভারি"), short: "", sub: t("Pay the rider in cash when your parcel arrives.", "পার্সেল হাতে পেয়ে রাইডারকে টাকা দিন।"), icon: "cash", colour: "bg-blk-lime", cta: t("Place order", "অর্ডার করুন") },
  pp_bkash_bkash: { title: t("bKash", "বিকাশ"), short: t("bKash", "বিকাশ"), sub: t("Pay now from your bKash account - fast & secure.", "এখনই বিকাশ থেকে পেমেন্ট করুন - দ্রুত ও নিরাপদ।"), icon: "mobile", colour: "bg-[#E2136E] text-white", cta: t("Pay with bKash", "বিকাশে পেমেন্ট") },
  pp_sslcommerz_sslcommerz: { title: t("Card, Nagad, Rocket & more", "কার্ড, নগদ, রকেট ও অন্যান্য"), short: t("Card", "কার্ড"), sub: t("Visa, Mastercard, Amex, Nagad, Rocket, net banking (SSLCommerz).", "ভিসা, মাস্টারকার্ড, অ্যামেক্স, নগদ, রকেট, নেট ব্যাংকিং (SSLCommerz)।"), icon: "card", colour: "bg-blk-paper", cta: t("Pay securely", "নিরাপদে পেমেন্ট") },
})
const SAVED = "kc_checkout"

export default function CheckoutForm({
  cart,
  customer,
  shippingOptions,
  providers,
}: {
  cart: HttpTypes.StoreCart
  customer: HttpTypes.StoreCustomer | null
  shippingOptions: Option[]
  providers: Provider[]
}) {
  const { countryCode } = useParams() as { countryCode: string }
  const t = useT()
  const lang = useLang()
  const PAY = payMethods(t)
  const router = useRouter()
  const search = useSearchParams()
  const payError = search.get("payment_error")
  const a: any = cart.shipping_address || customer?.addresses?.find((x) => x.is_default_shipping) || customer?.addresses?.[0] || {}

  const [f, setF] = useState({
    name: [a.first_name, a.last_name].filter(Boolean).join(" ") || [customer?.first_name, customer?.last_name].filter(Boolean).join(" "),
    phone: a.phone || customer?.phone || "",
    email: cart.email && !cart.email.endsWith("@phone.invalid") ? cart.email : customer?.email || "",
    district: a.city || "",
    area: a.address_2 || "",
    address: a.address_1 || "",
    note: String((cart.metadata as any)?.kc_note || ""),
    sms_ok: !!(cart.metadata as any)?.kc_sms_ok,
  })
  const ORDER = ["pp_system_default", "pp_bkash_bkash", "pp_sslcommerz_sslcommerz"]
  const known = ORDER.filter((id) => providers.some((p) => p.id === id))
  const current = (cart.payment_collection?.payment_sessions || []).find((s) => s.status === "pending")?.provider_id
  const [provider, setProvider] = useState<string>(current && known.includes(current) ? current : known[0] || "pp_system_default")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(payError)
  const [dismissedDetect, setDismissedDetect] = useState<string | null>(null)
  const [noteOpen, setNoteOpen] = useState(!!f.note)
  const [pending, start] = useTransition()
  const [leaving, setLeaving] = useState(false)
  const [, startDelivery] = useTransition()

  // guests: remember details on this device
  useEffect(() => {
    if (f.name || f.phone) return
    try {
      const s = JSON.parse(localStorage.getItem(SAVED) || "null")
      if (s) setF((x) => ({ ...x, ...s }))
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Location detect: read every zilla the area and address mention. Bangladesh reuses names
  // (Sherpur is a district and a Bogura thana, Gazipur a district and a Tangail thana), so:
  //   - the picked zilla appearing anywhere in the text counts as agreement — no prompt
  //   - otherwise the first other zilla is offered as a Yes/No question, never forced
  const mentioned = detectDistricts(`${f.area} ${f.address}`)
  const other = mentioned.filter((d) => d !== f.district)
  const suggest = f.district && other.length && !mentioned.includes(f.district) && dismissedDetect !== other[0] ? other[0] : null

  // the shopper typed exactly one zilla before picking one — use it, the delivery charge follows
  const mentionKey = mentioned.join("|")
  useEffect(() => {
    if (!f.district && mentioned.length === 1) setF((x) => ({ ...x, district: mentioned[0] }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mentionKey, f.district])

  const option = useMemo(() => {
    if (!f.district) return null
    const inside = isInsideDhaka(f.district)
    const byName = (n: string) => shippingOptions.find((o) => o.name.toLowerCase().includes(n))
    return (inside ? byName("inside") : byName("outside")) || shippingOptions[0] || null
  }, [f.district, shippingOptions])

  // set the delivery method as soon as the district is known, so totals update
  const lastOption = useRef<string | undefined>(cart.shipping_methods?.[0]?.shipping_option_id)
  useEffect(() => {
    if (option && option.id !== lastOption.current) {
      lastOption.current = option.id
      startDelivery(() => chooseDelivery(option.id))
    }
  }, [option])

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const v = e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value
    setF((x) => ({ ...x, [k]: v }))
    if (errors[k]) setErrors((er) => ({ ...er, [k]: "" }))
  }

  const validate = () => {
    const er: Record<string, string> = {}
    if (f.name.trim().length < 2) er.name = t("Your name, please", "আপনার নাম লিখুন")
    if (!normalizeBdPhone(f.phone)) er.phone = t("11-digit mobile number, e.g. 01712345678", "11 সংখ্যার মোবাইল নম্বর, যেমন 01712345678")
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) er.email = t("Check the email", "ইমেইলটি ঠিক করুন")
    if (!f.district) er.district = t("Choose your district", "জেলা বেছে নিন")
    if (f.address.trim().length < 5) er.address = t("House, road and area", "বাসা, রোড ও এলাকা লিখুন")
    setErrors(er)
    const first = Object.keys(er)[0]
    // focus the visible control (phones use a sheet row for the district)
    if (first) [`co-${first}-m`, `co-${first}`].map((id) => document.getElementById(id)).find((el) => el && el.offsetParent !== null)?.focus()
    return !first
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    // an unanswered location question comes first — the delivery charge depends on it
    if (suggest) {
      noticeRef.current?.scrollIntoView({ block: "center", behavior: "smooth" })
      return
    }
    if (!validate() || !option) return
    try {
      localStorage.setItem(SAVED, JSON.stringify({ name: f.name, phone: f.phone, email: f.email, district: f.district, area: f.area, address: f.address }))
    } catch {}
    start(async () => {
      let r: Awaited<ReturnType<typeof placeKcOrder>>
      try {
        r = await placeKcOrder({ ...f, shipping_option_id: option.id, provider_id: provider, countryCode })
      } catch {
        // the connection dropped: the order may or may not have reached the shop, so say that, and do not invite a double order
        setFormError(
          t(
            "We could not confirm your order because the connection dropped. Before you order again, check for our confirmation SMS or look it up under Track order, so you do not order twice.",
            "ইন্টারনেট চলে যাওয়ায় অর্ডারটি নিশ্চিত হয়নি। আবার অর্ডার করার আগে কনফার্মেশন এসএমএস দেখুন বা অর্ডার ট্র্যাক করুন, যাতে দুইবার অর্ডার না হয়।"
          )
        )
        return
      }
      if (!r.ok) {
        setFormError(r.error || t("Something went wrong", "কিছু একটা সমস্যা হয়েছে"))
        if (r.field) setErrors((er) => ({ ...er, [r.field!]: r.error || "" }))
        return
      }
      setLeaving(true)
      if (r.external) window.location.href = r.redirect!
      else router.push(r.redirect!)
    })
  }

  // phones: district sheet + bring server errors into view
  const [districtOpen, setDistrictOpen] = useState(false)
  const [districtQuery, setDistrictQuery] = useState("")
  const pickDistrict = (v: string) => {
    setF((x) => ({ ...x, district: v }))
    if (errors.district) setErrors((er) => ({ ...er, district: "" }))
    setDistrictOpen(false)
    setDistrictQuery("")
  }
  const alertRef = useRef<HTMLDivElement>(null)
  const noticeRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (formError) alertRef.current?.scrollIntoView({ block: "center", behavior: "smooth" })
  }, [formError])

  const fee = option ? Number((option as any).amount ?? 0) : null
  // what the shopper saves on this order (sale prices and promo code), shown under the total in the phone's bottom bar
  const saved = Math.max(0, (cart.items || []).reduce((n, i: any) => n + Number(i.compare_at_unit_price || i.unit_price) * Number(i.quantity), 0) - shelfSubtotal(cart)) + Number(cart.discount_total || 0)
  const money = (n: number) => convertToLocale({ amount: n, currency_code: cart.currency_code })
  const input = (err?: string) =>
    `mt-1.5 h-[50px] w-full rounded-xl border-2 bg-white px-4 text-[16px] outline-none transition-all focus:border-blk-green focus:shadow-[0_0_0_3px_rgba(0,135,63,0.18)] small:mt-0 small:h-[52px] small:rounded-2xl small:focus:border-blk-ink small:focus:shadow-[0_0_0_4px_rgba(0,135,63,0.22)] ${err ? "!border-red-600 motion-safe:animate-kc-wiggle" : "border-blk-ink"}`
  const label = "text-[14px] font-semibold text-blk-ink/70 small:text-[14px] small:font-bold small:text-blk-ink"
  const err = (k: string) => (errors[k] ? <p id={`co-${k}-err`} className="mt-1 text-[14px] font-semibold text-red-700">{errors[k]}</p> : null)
  /** ties a field to its error message for screen readers */
  const aria = (k: string) => (errors[k] ? { "aria-invalid": true, "aria-describedby": `co-${k}-err` } : {})
  const cta = PAY[provider]?.cta || t("Place order", "অর্ডার করুন")
  const online = onlinePaymentsLabel(providers)

  const terms = <LocalizedClientLink href="/terms" className="underline">{t("terms", "শর্তাবলি")}</LocalizedClientLink>
  const returns = <LocalizedClientLink href="/returns" className="underline">{t("return policy", "রিটার্ন নীতি")}</LocalizedClientLink>
  const agree = t(<>By placing your order you agree to our {terms} and {returns}.</>, <>অর্ডার করলে আপনি আমাদের {terms} ও {returns} মেনে নিচ্ছেন।</>)

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 small:gap-6" aria-busy={pending}>
      {formError && (
        <div ref={alertRef} role="alert" className="flex scroll-mt-[72px] items-start gap-3 rounded-2xl border-2 border-red-700 small:rounded-3xl bg-red-50 p-4 text-[16px] font-semibold text-red-800 motion-safe:animate-kc-fade-up">
          <Icon name="alert" size={20} className="mt-0.5 shrink-0" />
          <span className="flex-1">{formError}</span>
          <button type="button" onClick={() => setFormError(null)} aria-label={t("Dismiss", "বন্ধ করুন")}><Icon name="x" size={18} /></button>
        </div>
      )}

      <Section n={1} title={t("Your details", "আপনার তথ্য")} phoneTitle={t("Contact", "যোগাযোগ")}>
        <div className="grid gap-4 small:grid-cols-2">
          <div className="small:col-span-2">
            <label htmlFor="co-name" className={label}>{t("Full name", "পুরো নাম")}</label>
            <input id="co-name" autoComplete="name" autoCapitalize="words" enterKeyHint="next" value={f.name} onChange={set("name")} {...aria("name")} className={input(errors.name)} data-testid="shipping-first-name-input" />
            {err("name")}
          </div>
          <div>
            <label htmlFor="co-phone" className={label}>{t("Mobile number", "মোবাইল নম্বর")}</label>
            <input id="co-phone" type="tel" inputMode="tel" autoComplete="tel" enterKeyHint="next" placeholder="01XXXXXXXXX" value={f.phone} onChange={set("phone")} {...aria("phone")} className={input(errors.phone)} data-testid="shipping-phone-input" />
            {err("phone")}
          </div>
          <div>
            <label htmlFor="co-email" className={label}>{t("Email", "ইমেইল")} <span className="font-normal text-blk-ink/70">{t("(optional)", "(না দিলেও চলবে)")}</span></label>
            <input id="co-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="off" spellCheck={false} value={f.email} onChange={set("email")} {...aria("email")} className={input(errors.email)} data-testid="shipping-email-input" />
            {err("email")}
          </div>
        </div>
        <p className="mt-2 text-[14px] text-blk-ink/70">{t("We'll text your order updates to this number.", "অর্ডারের খবর এই নম্বরে SMS করা হবে।")}</p>
      </Section>

      <Section n={2} title={t("Delivery address", "ডেলিভারির ঠিকানা")} phoneTitle={t("Delivery", "ডেলিভারি")}>
        <div className="grid gap-4 small:grid-cols-2">
          <div>
            {/* phones: a row that opens a searchable sheet */}
            <div className="small:hidden">
              <span id="co-district-m-label" className={label}>{t("District", "জেলা")}</span>
              <button type="button" id="co-district-m" aria-labelledby="co-district-m-label co-district-m-value" {...aria("district")} onClick={() => setDistrictOpen(true)} aria-haspopup="dialog" className={`${input(errors.district)} flex items-center justify-between gap-2 text-left active:bg-blk-paper`}>
                <span id="co-district-m-value" className={`min-w-0 truncate ${f.district ? "" : "text-blk-ink/70"}`}>{f.district ? placeLabel(f.district, lang) : t("Choose district", "জেলা বেছে নিন")}</span>
                <Icon name="forward" size={18} className="shrink-0 text-blk-ink/70" />
              </button>
            </div>
            <label htmlFor="co-district" className={`${label} hidden small:inline`}>{t("District", "জেলা")}</label>
            <select id="co-district" {...aria("district")} value={f.district} onChange={set("district")} className={`${input(errors.district)} hidden appearance-none small:block bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2214%22 height=%2214%22 viewBox=%220 0 24 24%22><path d=%22M6 9l6 6 6-6%22 fill=%22none%22 stroke=%22%230E281A%22 stroke-width=%223%22/></svg>')] bg-[right_16px_center] bg-no-repeat pr-10`} data-testid="shipping-city-input">
              <option value="">{t("Choose district…", "জেলা বেছে নিন…")}</option>
              <optgroup label={t("Inside Dhaka", "ঢাকার ভিতরে")}>
                <option value={INSIDE_DHAKA}>{placeLabel(INSIDE_DHAKA, lang)}</option>
              </optgroup>
              {DIVISIONS.map((d) => (
                <optgroup key={d.division} label={t(`${d.division} division`, `${placeLabel(d.division, lang)} বিভাগ`)}>
                  {d.districts.map((x) => <option key={x} value={x}>{placeLabel(x, lang)}</option>)}
                </optgroup>
              ))}
            </select>
            {err("district")}
          </div>
          <div>
            <label htmlFor="co-area" className={label}>{t("Area / Thana", "এলাকা / থানা")}</label>
            <input id="co-area" autoComplete="address-level3" enterKeyHint="next" placeholder={isInsideDhaka(f.district) ? t("e.g. Dhanmondi, Mirpur 10", "যেমন ধানমন্ডি, মিরপুর 10") : t("e.g. Sadar, Upazila", "যেমন সদর, উপজেলা")} value={f.area} onChange={set("area")} className={input()} />
          </div>
          <div className="small:col-span-2">
            <label htmlFor="co-address" className={label}>{t("Full address", "পুরো ঠিকানা")}</label>
            <textarea id="co-address" rows={2} autoComplete="street-address" enterKeyHint="next" placeholder={t("House, road, block, landmark", "বাসা, রোড, ব্লক, কাছের পরিচিত জায়গা")} value={f.address} onChange={set("address")} {...aria("address")} className={`${input(errors.address)} h-auto min-h-[88px] py-3 small:min-h-0`} data-testid="shipping-address-input" />
            {err("address")}
          </div>
        </div>
        {!noteOpen ? (
          <button type="button" onClick={() => setNoteOpen(true)} className="-ml-1 mt-2 flex min-h-[44px] items-center gap-1.5 rounded-lg px-1 text-[16px] font-semibold text-blk-leaf active:opacity-60 small:ml-0 small:mt-3 small:block small:min-h-0 small:px-0 small:text-[14px] small:font-bold small:text-blk-ink small:underline small:underline-offset-4"><Icon name="plus" size={18} className="shrink-0 small:hidden" /><span className="hidden small:inline">+ </span>{t("Add a note for the rider", "রাইডারের জন্য নোট লিখুন")}</button>
        ) : (
          <div className="mt-4 motion-safe:animate-kc-fade-up">
            <label htmlFor="co-note" className={label}>{t("Note for the rider", "রাইডারের জন্য নোট")}</label>
            <input id="co-note" maxLength={300} autoComplete="off" enterKeyHint="done" placeholder={t("e.g. Call before coming, 3rd floor", "যেমন আসার আগে ফোন দিন, 3 তলা")} value={f.note} onChange={set("note")} className={input()} />
          </div>
        )}

        {suggest && (
          <div ref={noticeRef} className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border-2 border-amber-500 bg-amber-50 p-3 text-[14px] font-semibold text-amber-900 small:mt-5 small:rounded-2xl small:p-4 motion-safe:animate-kc-fade-up">
            <Icon name="pin" size={20} className="shrink-0" aria-hidden />
            <span className="min-w-[180px] flex-1">
              {isInsideDhaka(f.district) !== isInsideDhaka(suggest)
                ? t(
                    `Your address mentions ${placeLabel(suggest, lang)}, where the delivery charge is different. Is the parcel going there?`,
                    `আপনার ঠিকানায় ${placeLabel(suggest, "bn")} লেখা আছে, ওখানে ডেলিভারি চার্জ আলাদা। পার্সেল কি ওখানে যাবে?`,
                  )
                : t(`Your address mentions ${placeLabel(suggest, lang)}. Is the parcel going there?`, `আপনার ঠিকানায় ${placeLabel(suggest, "bn")} লেখা আছে। পার্সেল কি ওখানে যাবে?`)}
            </span>
            <span className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setF((x) => ({ ...x, district: suggest }))} className="min-h-[44px] rounded-full bg-blk-ink px-4 text-[14px] font-bold text-white active:opacity-70">
                {t(`Yes, deliver to ${placeLabel(suggest, lang)}`, `হ্যাঁ, ${placeLabel(suggest, "bn")} এ পাঠান`)}
              </button>
              <button type="button" onClick={() => setDismissedDetect(suggest)} className="min-h-[44px] rounded-full border-2 border-amber-700 px-4 text-[14px] font-bold text-amber-900 active:opacity-70">
                {t("No", "না")}
              </button>
            </span>
          </div>
        )}

        <div className={`mt-4 overflow-hidden rounded-xl border-2 transition-all duration-500 small:mt-5 small:rounded-3xl ${option ? "border-blk-ink bg-blk-lime" : "border-dashed border-blk-ink/30 bg-blk-paper"}`} aria-live="polite">
          {option ? (
            <div key={option.id} className="flex items-center justify-between gap-3 p-3 motion-safe:animate-kc-fade-up small:p-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 border-blk-ink bg-white text-[20px] small:h-11 small:w-11" aria-hidden><Icon name="truck" size={20} /></span>
                <div>
                  <p className="text-[16px] font-bold small:text-[16px] small:font-black">{isInsideDhaka(f.district) ? t(option.name, "ঢাকার ভিতরে") : t(option.name, "ঢাকার বাইরে")}</p>
                  <p className="text-[14px] font-semibold text-blk-ink/70"><span suppressHydrationWarning>{t(`Arrives ${arrival("en-GB", ...(isInsideDhaka(f.district) ? SITE.delivery.insideDays : SITE.delivery.outsideDays))}`, `পৌঁছাবে ${arrival("bn-BD-u-nu-latn", ...(isInsideDhaka(f.district) ? SITE.delivery.insideDays : SITE.delivery.outsideDays))}`)}</span> · {online ? t(`Cash, ${online.replace(" & ", " or ")}`, `ক্যাশ, ${online.replace("bKash", "বিকাশ").replace(" & ", " বা ").replace("card", "কার্ড")}`) : t("Cash on delivery", "ক্যাশ অন ডেলিভারি")}</p>
                </div>
              </div>
              <p className="shrink-0 text-[16px] font-bold small:text-[18px] small:font-black" data-testid="delivery-option-price">{fee === 0 ? <span className="rounded-full bg-blk-green px-3 py-1 text-[14px] text-white">{t("Free", "ফ্রি")}</span> : fee !== null ? money(fee) : ""}</p>
            </div>
          ) : (
            <p className="p-3 text-[14px] font-semibold text-blk-ink/70 small:p-4">{t("Choose your district to see the delivery charge.", "ডেলিভারি চার্জ দেখতে জেলা বেছে নিন।")}</p>
          )}
        </div>
      </Section>

      <Section n={3} title={t("Payment", "পেমেন্ট")}>
        <div className="-mx-4 grid divide-y divide-blk-ink/10 small:mx-0 small:gap-3 small:divide-y-0" role="radiogroup" aria-label={t("Payment method", "পেমেন্টের উপায়")}>
          {known.map((id) => {
            const p = PAY[id]
            const on = provider === id
            return (
              <label key={id} className={`group relative flex min-h-[60px] cursor-pointer items-center gap-3 bg-white px-4 py-3 transition-all duration-300 active:bg-blk-paper small:gap-4 small:rounded-3xl small:border-2 small:p-4 small:active:bg-white ${on ? "small:-translate-y-0.5 small:border-blk-ink small:shadow-[5px_5px_0_rgb(var(--kc-shadow))]" : "small:border-blk-ink/20 small:hover:border-blk-ink/60"}`} data-testid="radio-button">
                <input type="radio" name="provider" value={id} checked={on} onChange={() => setProvider(id)} className="peer sr-only" />
                <span className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[8px] text-[24px] small:h-12 small:w-12 small:rounded-2xl small:border-2 small:border-blk-ink ${p.colour} transition-transform duration-300 ${on ? "small:-rotate-6 small:scale-110" : ""}`} aria-hidden><Icon name={p.icon} size={18} className="small:hidden" /><Icon name={p.icon} size={22} className="hidden small:block" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold small:font-black">{p.title}</span>
                  <span className="block text-[14px] leading-snug text-blk-ink/70 small:leading-normal small:text-blk-ink/70">{p.sub}</span>
                </span>
                <span className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2 transition-all small:h-6 small:w-6 small:border-blk-ink ${on ? "border-blk-green bg-blk-green" : "border-blk-ink/25 bg-white"} peer-focus-visible:ring-4 peer-focus-visible:ring-blk-green/40`}>
                  {on && <span className="h-2.5 w-2.5 rounded-full bg-white motion-safe:animate-kc-pop" />}
                </span>
              </label>
            )
          })}
        </div>
        {provider !== "pp_system_default" && (
          <p className="mt-3 flex items-start gap-2 text-[14px] font-semibold text-blk-ink/70 small:items-center motion-safe:animate-kc-fade-up"><Icon name="lock" size={16} className="shrink-0" />{t(`You'll finish paying on the secure ${PAY[provider]?.short} page, then come straight back here.`, `${PAY[provider]?.short} এর নিরাপদ পেজে পেমেন্ট শেষ করে আবার এখানেই ফিরে আসবেন।`)}</p>
        )}
      </Section>

      <label className="flex items-start gap-3 px-1 text-[14px] leading-snug text-blk-ink/80 small:px-0 small:leading-normal small:text-blk-ink">
        <input type="checkbox" checked={f.sms_ok} onChange={set("sms_ok")} className="mt-0.5 h-5 w-5 accent-[#00873F]" />
        <span>{t("Text me offers and a reminder if I leave items in my bag.", "অফার আর ব্যাগে পণ্য রয়ে গেলে মনে করিয়ে দিতে আমাকে SMS দিন।")} <span className="text-blk-ink/70">{t("(Order updates are always sent.)", "(অর্ডারের খবর সবসময় পাঠানো হয়।)")}</span></span>
      </label>

      <p className="px-1 text-[14px] leading-snug text-blk-ink/70 small:hidden">
        {agree}
      </p>

      {/* phones: fixed action bar (total + button); desktop: in-flow button */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t border-blk-ink/10 bg-white/85 px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur-xl backdrop-saturate-150 small:static small:z-10 small:block small:border-0 small:bg-transparent small:p-0 small:backdrop-blur-none">
        <div className="shrink-0 small:hidden">
          <p className="text-[14px] leading-tight text-blk-ink/70">{t("Total", "মোট")}</p>
          <p key={Number(cart.total)} className="text-[20px] font-extrabold leading-tight tabular-nums motion-safe:animate-kc-pop" data-testid="checkout-bar-total">{money(Number(cart.total))}</p>
          {saved > 0 && <p className="text-[12px] font-semibold leading-tight text-blk-leaf" data-testid="checkout-bar-saved">{t(`Saved ${money(saved)}`, `সাশ্রয় ${money(saved)}`)}</p>}
        </div>
        <button
          type="submit"
          disabled={pending || leaving}
          className="relative flex h-[50px] min-w-0 flex-1 items-center justify-center gap-2 overflow-hidden rounded-[14px] bg-blk-green text-[16px] font-semibold text-white transition-all active:scale-[0.98] disabled:cursor-wait disabled:opacity-80 small:h-16 small:w-full small:gap-3 small:rounded-full small:border-2 small:border-blk-ink small:text-[20px] small:font-black small:shadow-[5px_5px_0_rgb(var(--kc-shadow))] small:hover:-translate-y-0.5 small:hover:bg-blk-ink small:active:translate-y-0.5 small:active:scale-100 small:active:shadow-none small:disabled:opacity-100"
          data-testid="submit-order-button"
        >
          {pending || leaving ? (
            <>
              <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-[3px] border-white/40 border-t-white" />
              <span className="truncate">{provider === "pp_system_default" ? t("Placing your order…", "অর্ডার হচ্ছে…") : t("Opening secure payment…", "পেমেন্ট পেজ খুলছে…")}</span>
            </>
          ) : (
            <>
              <span className="truncate">{cta}<span className="hidden small:inline"> ·</span></span>
              <span key={Number(cart.total)} className="hidden motion-safe:animate-kc-pop small:inline">{money(Number(cart.total))}</span>
            </>
          )}
        </button>
        <p className="mt-2 hidden text-center text-[12px] text-blk-ink/70 small:block">
          {agree}
        </p>
      </div>

      <Sheet open={districtOpen} onClose={() => { setDistrictOpen(false); setDistrictQuery("") }} title={t("District", "জেলা")}>
        <DistrictList query={districtQuery} setQuery={setDistrictQuery} value={f.district} onPick={pickDistrict} />
      </Sheet>
    </form>
  )
}

/** Searchable list of the 64 districts (phones). */
function DistrictList({ query, setQuery, value, onPick }: { query: string; setQuery: (q: string) => void; value: string; onPick: (v: string) => void }) {
  const t = useT()
  const lang = useLang()
  const q = query.trim().toLowerCase()
  // the search matches the English and the Bangla name, whichever the shopper types
  const hit = (...names: string[]) => names.some((n) => n.toLowerCase().includes(q))
  const groups = [{ division: t("Inside Dhaka", "ঢাকার ভিতরে"), en: "Inside Dhaka", districts: [INSIDE_DHAKA] }, ...DIVISIONS.map((d) => ({ division: t(`${d.division} division`, `${placeLabel(d.division, lang)} বিভাগ`), en: `${d.division} division`, districts: d.districts }))]
    .map((g) => ({ ...g, districts: q ? g.districts.filter((x) => hit(x, placeLabel(x, "bn"), g.en, g.division)) : g.districts }))
    .filter((g) => g.districts.length)
  return (
    <div>
      <div className="sticky top-0 z-10 -mx-4 bg-white px-4 pb-3">
        <label className="flex h-11 items-center gap-2 rounded-xl bg-blk-paper px-3 text-blk-ink/70 focus-within:ring-2 focus-within:ring-blk-ink">
          <Icon name="search" size={18} className="shrink-0" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("Search districts", "জেলা খুঁজুন")}
            aria-label={t("Search districts", "জেলা খুঁজুন")}
            autoComplete="off"
            enterKeyHint="search"
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-blk-ink outline-none placeholder:text-blk-ink/70"
          />
        </label>
      </div>
      {groups.length === 0 && <p className="py-10 text-center text-[16px] text-blk-ink/70">{t(`No district matches “${query}”.`, `“${query}” নামে কোনো জেলা পাওয়া যায়নি।`)}</p>}
      <div className="grid gap-5">
        {groups.map((g) => (
          <section key={g.division}>
            <h3 className="px-1 pb-1.5 text-[14px] font-semibold text-blk-ink/70">{g.division}</h3>
            <ul className="overflow-hidden rounded-xl bg-blk-paper">
              {g.districts.map((d) => {
                const on = d === value
                return (
                  <li key={d} className="[&+&]:border-t [&+&]:border-blk-ink/10">
                    <button type="button" onClick={() => onPick(d)} className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 text-left text-[16px] active:bg-blk-ink/5" aria-pressed={on}>
                      <span>{placeLabel(d, lang)}</span>
                      {on && <Icon name="check" size={20} className="shrink-0 text-blk-leaf" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

function Section({ n, title, phoneTitle, children }: { n: number; title: string; phoneTitle?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl bg-white p-4 motion-safe:animate-kc-fade-up small:rounded-[28px] small:border-2 small:border-blk-ink small:p-7" style={{ animationDelay: `${n * 80}ms` }}>
      <h2 className="mb-3 flex items-center gap-3 text-[16px] font-bold small:mb-4 small:text-[24px] small:font-black">
        <span className="hidden h-9 w-9 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime text-[16px] small:flex">{n}</span>
        <span className="small:hidden">{phoneTitle || title}</span>
        <span className="hidden small:inline">{title}</span>
      </h2>
      {children}
    </section>
  )
}

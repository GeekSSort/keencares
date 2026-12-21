"use client"

import { deliveryIsFree } from "@lib/util/delivery"
import { useFreeDeliveryOver } from "@modules/common/components/free-delivery"
import { useShop } from "@modules/common/components/shop-details"
import { chooseDelivery, placeKcOrder } from "@lib/data/checkout"
import { DIVISIONS, INSIDE_DHAKA, detectDistricts, isInsideDhaka, normalizeBdPhone, placeLabel } from "@lib/util/bd-districts"
import { convertToLocale } from "@lib/util/money"
import { SITE } from "@lib/site"
import { arrival } from "@lib/util/arrival"
import { shelfSubtotal } from "@lib/util/tax"
import { estimatedTotal } from "@lib/util/delivery"
import { dhakaAreaIn } from "@lib/util/dhaka-areas"
import { stat } from "@lib/util/stats"
import { lineItems } from "@lib/tracking/item"
import { adMatch } from "@lib/tracking/match"
import { CURRENCY, itemsValue, type PaymentType, type ShippingTier } from "@lib/tracking/events"
import { markSmsOptIn, once, takeBuyNow, track } from "@lib/tracking/track"
import { divisionOf } from "@lib/util/bd-districts"
import type { T } from "@lib/i18n"
import { useLang, useT } from "@lib/i18n/client"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import PromoCode from "@modules/kc-cart/promo-code"
import { Icon, type IconName } from "@modules/common/icons/kc-icons"
import Sheet from "@modules/mobile/sheet"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState, useTransition } from "react"

type Option = HttpTypes.StoreCartShippingOption
type Provider = { id: string }

// `cta` is what the button does; `ctaSub` says how it is paid (a second line on phones, after a dot on computers)
const payMethods = (t: T): Record<string, { title: string; short: string; sub: string; icon: IconName; colour: string; cta: string; ctaSub?: string }> => ({
  pp_system_default: { title: t("Cash on Delivery", "ক্যাশ অন ডেলিভারি"), short: "", sub: t("Pay the rider in cash when your parcel arrives.", "পার্সেল হাতে পেয়ে রাইডারকে টাকা দিন।"), icon: "cash", colour: "bg-blk-lime", cta: t("Place order", "অর্ডার করুন"), ctaSub: t("Cash on delivery", "ক্যাশ অন ডেলিভারি") },
  pp_bkash_bkash: { title: t("bKash", "বিকাশ"), short: t("bKash", "বিকাশ"), sub: t("Pay now from your bKash account - fast & secure.", "এখনই বিকাশ থেকে পেমেন্ট করুন - দ্রুত ও নিরাপদ।"), icon: "mobile", colour: "bg-[#E2136E] text-white", cta: t("Pay with bKash", "বিকাশে পেমেন্ট") },
  pp_sslcommerz_sslcommerz: { title: t("Card, Nagad, Rocket & more", "কার্ড, নগদ, রকেট ও অন্যান্য"), short: t("Card", "কার্ড"), sub: t("Visa, Mastercard, Amex, Nagad, Rocket, net banking (SSLCommerz).", "ভিসা, মাস্টারকার্ড, অ্যামেক্স, নগদ, রকেট, নেট ব্যাংকিং (SSLCommerz)।"), icon: "card", colour: "bg-blk-paper", cta: t("Pay securely", "নিরাপদে পেমেন্ট") },
})
const SAVED = "kc_checkout"
/**
 * The boxes in the order a shopper fills them, the same on every screen; Enter walks along this list (see `onEnter`). Who you are, then
 * the address the way it is written on a parcel: house and road, area, district. A Dhaka neighbourhood typed in the area picks the
 * district by itself, and the district step is skipped once one is chosen. The delivery charge follows the district, then the rider
 * note, payment and last the promo code, right above the total.
 */
const FIELD_ORDER = ["co-name", "co-phone", "co-email", "co-address", "co-area", "co-district"]
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
/** the notes riders hear most; one tap adds the sentence to the rider note */
const NOTE_CHIPS = (t: T) => [t("Call before coming", "আসার আগে ফোন দিন"), t("Leave with the guard", "গার্ডের কাছে রেখে যান"), t("Deliver after 5 pm", "বিকেল ৫টার পরে দিন")]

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
  const shop = useShop()
  const { countryCode } = useParams() as { countryCode: string }
  const t = useT()
  const freeOver = useFreeDeliveryOver()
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

  // ---- analytics (plan 8.5): begin_checkout once per bag per visit, then contact, delivery and payment as the form is filled
  const trackItems = useMemo(() => lineItems(cart.items as any), [cart.items])
  const ecom = () => ({ currency: CURRENCY, value: itemsValue(trackItems), items: trackItems })
  const who = () => adMatch({ phone: f.phone, email: f.email, name: f.name, district: f.district, division: f.district ? divisionOf(f.district) : "", customerId: customer?.id })
  const sentContact = useRef(false)
  const sentTier = useRef<string | null>(null)
  useEffect(() => {
    if (!trackItems.length || !once(`kc_bc_${cart.id}`)) return
    const coupon = ((cart as any).promotions || []).map((p: any) => p.code).filter(Boolean).join(",")
    track("begin_checkout", { checkout_type: takeBuyNow() ? "buy_now" : "cart", ecommerce: { ...ecom(), ...(coupon ? { coupon } : {}) } })
  }, [cart.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const [formError, setFormError] = useState<string | null>(payError)
  const [dismissedDetect, setDismissedDetect] = useState<string | null>(null)
  const [noteOpen, setNoteOpen] = useState(!!f.note)
  // the email box is not asked for first: it opens from a link, or at once when an address is already known
  const [emailOpen, setEmailOpen] = useState(!!f.email)
  const focusEmail = useRef(false)
  useEffect(() => {
    if (emailOpen && focusEmail.current) {
      focusEmail.current = false
      document.getElementById("co-email")?.focus()
    }
  }, [emailOpen])
  const [pending, start] = useTransition()
  const [leaving, setLeaving] = useState(false)
  const [, startDelivery] = useTransition()

  // guests: remember details on this device
  useEffect(() => {
    if (f.name || f.phone) return
    try {
      const s = JSON.parse(localStorage.getItem(SAVED) || "null")
      if (s) {
        setF((x) => ({ ...x, ...s }))
        if (s.email) setEmailOpen(true)
      }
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

  // the shopper typed exactly one zilla before picking one — use it, the delivery charge follows. No zilla but a Dhaka city neighbourhood
  // ("Dhanmondi 27", "মিরপুর ১০"): Dhaka City, said under the boxes with a way to change it (`autoFrom`), so most Dhaka orders never open the list
  const mentionKey = mentioned.join("|")
  const dhakaArea = mentioned.length ? null : dhakaAreaIn(f.area) || dhakaAreaIn(f.address)
  const [autoFrom, setAutoFrom] = useState<string | null>(null)
  useEffect(() => {
    if (f.district) return
    if (mentioned.length === 1) setF((x) => ({ ...x, district: mentioned[0] }))
    else if (dhakaArea) {
      setF((x) => ({ ...x, district: INSIDE_DHAKA }))
      setAutoFrom(dhakaArea)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mentionKey, dhakaArea, f.district])

  // both delivery choices are shown from the start (charge and arrival date); the district decides which one applies
  const zones = useMemo(() => {
    const byName = (n: string) => shippingOptions.find((o) => o.name.toLowerCase().includes(n))
    return { inside: byName("inside") || null, outside: byName("outside") || null }
  }, [shippingOptions])
  const option = useMemo(() => {
    if (!f.district) return null
    return (isInsideDhaka(f.district) ? zones.inside : zones.outside) || shippingOptions[0] || null
  }, [f.district, zones, shippingOptions])
  const tier = (): ShippingTier => (deliveryIsFree(cart, freeOver) ? "free" : isInsideDhaka(f.district) ? "inside_dhaka" : "outside_dhaka")
  const shippingInfo = () => {
    if (!f.district || f.address.trim().length < 5 || sentTier.current === tier()) return
    sentTier.current = tier()
    const fee = Number((option as any)?.calculated_price?.calculated_amount ?? (option as any)?.amount ?? 0)
    track("add_shipping_info", { shipping_tier: tier(), user_district: f.district, ecommerce: { ...ecom(), shipping: tier() === "free" ? 0 : fee }, user_data: who() })
  }
  const onLeaveBox = (e: React.FocusEvent<HTMLFormElement>) => {
    const id = (e.target as HTMLElement).id
    if (id === "co-phone" && !sentContact.current && normalizeBdPhone(f.phone)) {
      sentContact.current = true
      track("add_contact_info", { user_data: who() })
    }
    if (id === "co-address") shippingInfo()
  }

  // the delivery tier can change after the address is typed (a new district): add_shipping_info again (plan 8.5)
  useEffect(() => { if (sentTier.current !== null || f.address.trim().length >= 5) shippingInfo() }, [f.district]) // eslint-disable-line react-hooks/exhaustive-deps

  // set the delivery method as soon as the district is known, so totals update
  const lastOption = useRef<string | undefined>(cart.shipping_methods?.[0]?.shipping_option_id)
  useEffect(() => {
    if (option && option.id !== lastOption.current) {
      lastOption.current = option.id
      startDelivery(() => chooseDelivery(option.id))
    }
  }, [option])

  // the total moves the moment a district is chosen: the server needs about a second to put the delivery option on the bag, so until it
  // has, the chosen option's charge is added here (`estimatedTotal` gives null when it cannot be sure, then the server's total shows)
  const shownTotal = estimatedTotal({
    total: Number(cart.total),
    taxTotal: Number((cart as any).tax_total || 0),
    methods: cart.shipping_methods as any,
    optionId: option?.id || null,
    amount: option ? Number((option as any).amount ?? 0) : null,
  }) ?? Number(cart.total)

  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
    const v = e.target.type === "checkbox" ? (e.target as HTMLInputElement).checked : e.target.value
    setF((x) => ({ ...x, [k]: v }))
    if (errors[k]) setErrors((er) => ({ ...er, [k]: "" }))
  }

  /** adds a ready-made sentence to the rider note, or takes it out again when it is already there */
  const toggleNote = (sentence: string) =>
    setF((x) => {
      const parts = x.note.split(/\s*[.;]\s*/).map((p) => p.trim()).filter(Boolean)
      const next = parts.includes(sentence) ? parts.filter((p) => p !== sentence) : [...parts, sentence]
      return { ...x, note: next.join(". ") }
    })

  // Background save: once every box is valid, the details go to the bag a moment after typing stops (`/api/checkout/save`, a route so it
  // never waits in the queue of server actions). Place order then only checks them instead of writing them (about 0.4 s less behind the
  // button). Saves still on their way are awaited before Place order, so a late one can never overwrite what the order is placed with.
  const detailsKey = JSON.stringify([f.name, f.phone, f.email, f.district, f.area, f.address, f.note, f.sms_ok])
  const ready = f.name.trim().length >= 2 && !!normalizeBdPhone(f.phone) && !!f.district && f.address.trim().length >= 5 && (!f.email || EMAIL_RE.test(f.email))
  const savedKey = useRef(cart.shipping_address?.address_1 ? detailsKey : "")
  const saving = useRef<Promise<unknown>>(Promise.resolve())
  useEffect(() => {
    if (!ready || detailsKey === savedKey.current) return
    const id = setTimeout(() => {
      const key = detailsKey
      const sent = fetch("/api/checkout/save", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...f, countryCode }) })
        .then((r) => (r.ok ? r.json() : { ok: false }))
        .then((r: { ok?: boolean }) => { if (r.ok) savedKey.current = key })
        .catch(() => {})
      saving.current = Promise.all([saving.current, sent])
    }, 600)
    return () => clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detailsKey, ready])

  const validate = () => {
    const er: Record<string, string> = {}
    if (f.name.trim().length < 2) er.name = t("Your name, please", "আপনার নাম লিখুন")
    if (!normalizeBdPhone(f.phone)) er.phone = t("11-digit mobile number, e.g. 01712345678", "11 সংখ্যার মোবাইল নম্বর, যেমন 01712345678")
    if (f.email && !EMAIL_RE.test(f.email)) er.email = t("Check the email", "ইমেইলটি ঠিক করুন")
    // in the order of the form, so the first wrong box is the one focused
    if (f.address.trim().length < 5) er.address = t("House, road and area", "বাসা, রোড ও এলাকা লিখুন")
    if (!f.district) er.district = t("Choose your district", "জেলা বেছে নিন")
    setErrors(er)
    const first = Object.keys(er)[0]
    if (first) stat("checkout-error", { field: first })
    for (const k of Object.keys(er)) track("form_error", { form_id: "checkout", field: k, error: k === "district" || (k === "name" && !f.name.trim()) || (k === "address" && !f.address.trim()) ? "required" : k === "phone" && !f.phone.trim() ? "required" : k === "address" || k === "name" ? "too_short" : "invalid_format" })
    // focus the visible control (phones use a sheet row for the district)
    if (first) [`co-${first}-m`, `co-${first}`].map((id) => document.getElementById(id)).find((el) => el && el.offsetParent !== null)?.focus()
    return !first
  }

  /**
   * The phone keyboard's "Next" key is an Enter press, and Enter in a text box sends the whole form, so "Next" used to try to place the order
   * and fill the page with errors. Enter now moves to the next box (the district box opens its list); the last box just closes the keyboard.
   * Order sends only from the button. Boxes the shopper cannot see (a closed email box, the other district control) are skipped.
   * The address box is a text area: Enter moves on from it too (it is now in the middle of the list), Shift+Enter still starts a new line.
   */
  const onEnter = (e: React.KeyboardEvent<HTMLFormElement>) => {
    const el = e.target
    if (e.key !== "Enter" || e.nativeEvent.isComposing || !FIELD_ORDER.includes((el as HTMLElement).id)) return
    if (!(el instanceof HTMLInputElement) && !(el instanceof HTMLTextAreaElement && !e.shiftKey)) return
    e.preventDefault()
    const shown = (id: string) => {
      const n = document.getElementById(id)
      return n && n.offsetParent !== null ? n : null
    }
    for (const id of FIELD_ORDER.slice(FIELD_ORDER.indexOf(el.id) + 1)) {
      if (id === "co-district") {
        if (f.district) continue
        const box = shown("co-district-m") || shown("co-district")
        if (box instanceof HTMLButtonElement) box.click()
        else box?.focus()
        if (box) return
        continue
      }
      const next = shown(id)
      if (next) {
        next.focus()
        return
      }
    }
    el.blur()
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
    const payment: PaymentType = provider.includes("bkash") ? "bkash" : provider.includes("sslcommerz") ? "card" : "cod"
    track("add_payment_info", { payment_type: payment, ecommerce: ecom(), user_data: who() })
    markSmsOptIn(!!f.sms_ok)
    try {
      localStorage.setItem(SAVED, JSON.stringify({ name: f.name, phone: f.phone, email: f.email, district: f.district, area: f.area, address: f.address }))
    } catch {}
    start(async () => {
      let r: Awaited<ReturnType<typeof placeKcOrder>>
      try {
        await saving.current
        r = await placeKcOrder({ ...f, shipping_option_id: option.id, provider_id: provider, countryCode, saved: savedKey.current === detailsKey })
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
        stat("order-refused", { field: r.field || "other" })
        track("form_error", { form_id: "checkout", field: r.field || "other", error: "server" })
        setFormError(r.error || t("Something went wrong", "কিছু একটা সমস্যা হয়েছে"))
        if (r.field) setErrors((er) => ({ ...er, [r.field!]: r.error || "" }))
        return
      }
      setLeaving(true)
      const to = r.redirect || ""
      // a gateway page is a web address (https live, http for the test gateways); anything else stays inside the shop
      if (r.external && /^https?:\/\//i.test(to)) window.location.href = to
      else router.push(to.startsWith("/") && !to.startsWith("//") ? to : "/")
    })
  }

  // phones: district sheet + bring server errors into view
  const [districtOpen, setDistrictOpen] = useState(false)
  const [districtQuery, setDistrictQuery] = useState("")
  const pickDistrict = (v: string) => {
    setAutoFrom(null)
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

  // what the shopper saves on this order (sale prices and promo code), shown under the total in the phone's bottom bar
  const saved = Math.max(0, (cart.items || []).reduce((n, i: any) => n + Number(i.compare_at_unit_price || i.unit_price) * Number(i.quantity), 0) - shelfSubtotal(cart)) + Number(cart.discount_total || 0)
  const money = (n: number) => convertToLocale({ amount: n, currency_code: cart.currency_code })
  const input = (err?: string) =>
    `mt-1 h-12 w-full rounded-xl border-2 bg-white px-4 text-[16px] outline-none transition-all focus:border-blk-green focus:shadow-[0_0_0_3px_rgba(0,135,63,0.18)] small:mt-0 small:h-[52px] small:rounded-xl small:border small:focus:shadow-[0_0_0_4px_rgba(0,135,63,0.2)] ${err ? "!border-red-600 motion-safe:animate-kc-wiggle" : "border-blk-ink small:border-blk-ink/25"}`
  const label = "text-[14px] font-semibold text-blk-ink/70 small:text-[14px] small:font-bold small:text-blk-ink"
  const err = (k: string) => (errors[k] ? <p id={`co-${k}-err`} className="mt-1 text-[14px] font-semibold text-red-700">{errors[k]}</p> : null)
  /** ties a field to its error message for screen readers */
  const aria = (k: string) => (errors[k] ? { "aria-invalid": true, "aria-describedby": `co-${k}-err` } : {})
  const cta = PAY[provider]?.cta || t("Place order", "অর্ডার করুন")
  const ctaSub = PAY[provider]?.ctaSub

  const terms = <LocalizedClientLink href="/terms" className="underline">{t("terms", "শর্তাবলি")}</LocalizedClientLink>
  const returns = <LocalizedClientLink href="/returns" className="underline">{t("return policy", "রিটার্ন নীতি")}</LocalizedClientLink>
  const agree = t(<>By placing your order you agree to our {terms} and {returns}.</>, <>অর্ডার করলে আপনি আমাদের {terms} ও {returns} মেনে নিচ্ছেন।</>)

  return (
    <form onSubmit={submit} onKeyDown={onEnter} onBlur={onLeaveBox} noValidate data-clarity-mask="true" className="grid gap-3 small:gap-6" aria-busy={pending}>
      {formError && (
        <div ref={alertRef} role="alert" className="flex scroll-mt-[72px] items-start gap-3 rounded-2xl border-2 border-red-700 small:rounded-3xl bg-red-50 p-4 text-[16px] font-semibold text-red-800 motion-safe:animate-kc-fade-up">
          <Icon name="alert" size={20} className="mt-0.5 shrink-0" />
          <span className="flex-1">{formError}</span>
          <button type="button" onClick={() => setFormError(null)} aria-label={t("Dismiss", "বন্ধ করুন")}><Icon name="x" size={18} /></button>
        </div>
      )}

      <Section n={1} title={t("Your details", "আপনার তথ্য")} phoneTitle={t("Contact", "যোগাযোগ")}>
        {/* name, then the mobile number: the order people give them in */}
        <div className="grid gap-3 small:grid-cols-2 small:gap-4">
          <div>
            <label htmlFor="co-name" className={label}>{t("Full name", "পুরো নাম")}</label>
            <input id="co-name" autoComplete="name" autoCapitalize="words" enterKeyHint="next" value={f.name} onChange={set("name")} {...aria("name")} className={input(errors.name)} data-testid="shipping-first-name-input" />
            {err("name")}
          </div>
          <div>
            <label htmlFor="co-phone" className={label}>{t("Mobile number", "মোবাইল নম্বর")}</label>
            <input id="co-phone" type="tel" inputMode="tel" autoComplete="tel" enterKeyHint="next" placeholder="01XXXXXXXXX" value={f.phone} onChange={set("phone")} {...aria("phone")} className={input(errors.phone)} data-testid="shipping-phone-input" />
            {err("phone")}
            {!errors.phone && normalizeBdPhone(f.phone) && (
              <p className="mt-1 flex items-center gap-1.5 text-[14px] font-semibold text-blk-leaf motion-safe:animate-kc-fade-up"><Icon name="check" size={16} className="shrink-0" />{t("Number looks good", "নম্বরটি ঠিক আছে")}</p>
            )}
          </div>
          <div className="small:col-span-2">
            {emailOpen ? (
              <div className="motion-safe:animate-kc-fade-up">
                <label htmlFor="co-email" className={label}>{t("Email", "ইমেইল")} <span className="font-normal text-blk-ink/70">{t("(optional)", "(না দিলেও চলবে)")}</span></label>
                <input id="co-email" type="email" inputMode="email" autoComplete="email" autoCapitalize="off" spellCheck={false} value={f.email} onChange={set("email")} {...aria("email")} className={input(errors.email)} data-testid="shipping-email-input" />
                {err("email")}
              </div>
            ) : (
              <button type="button" onClick={() => { focusEmail.current = true; setEmailOpen(true) }} className="-ml-1 flex min-h-[44px] items-center gap-1.5 rounded-lg px-1 text-[16px] font-semibold text-blk-leaf active:opacity-60 small:ml-0 small:min-h-0 small:px-0 small:text-[14px] small:font-bold">
                <Icon name="plus" size={18} className="shrink-0" />{t("Add email (optional)", "ইমেইল যোগ করুন (ঐচ্ছিক)")}
              </button>
            )}
          </div>
        </div>
        <p className="mt-2 text-[14px] text-blk-ink/70">{t("We'll text your order updates to this number.", "অর্ডারের খবর এই নম্বরে SMS করা হবে।")}</p>
      </Section>

      <Section n={2} title={t("Delivery address", "ডেলিভারির ঠিকানা")} phoneTitle={t("Delivery", "ডেলিভারি")}>
        <div className="grid grid-cols-2 gap-x-3 gap-y-3 small:gap-4">
          {/* the address as it is written on a parcel: house and road, then area, then district (a Dhaka neighbourhood typed in the area
              chooses the district by itself); the same order on every screen, and the delivery charge comes after the district */}
          <div className="col-span-2">
            <label htmlFor="co-address" className={label}>{t("House, road, landmark", "বাসা, রোড, কাছের জায়গা")}</label>
            <textarea id="co-address" rows={2} autoComplete="street-address" enterKeyHint="next" placeholder={t("e.g. House 12, Road 5, 3rd floor, near the mosque", "যেমন বাসা ১২, রোড ৫, ৩ তলা, মসজিদের পাশে")} value={f.address} onChange={set("address")} {...aria("address")} className={`${input(errors.address)} h-auto min-h-[88px] py-3 small:min-h-0`} data-testid="shipping-address-input" />
            {err("address")}
          </div>
          <div>
            <label htmlFor="co-area" className={label}>{t("Area / Thana", "এলাকা / থানা")}</label>
            <input id="co-area" autoComplete="address-level3" enterKeyHint="next" placeholder={!f.district || isInsideDhaka(f.district) ? t("e.g. Dhanmondi", "যেমন ধানমন্ডি") : t("e.g. Sadar", "যেমন সদর")} value={f.area} onChange={set("area")} className={input()} data-testid="shipping-area-input" />
          </div>
          <div>
            {/* phones: a row that opens a searchable sheet */}
            <div className="small:hidden">
              <span id="co-district-m-label" className={label}>{t("District", "জেলা")}</span>
              <button type="button" id="co-district-m" aria-labelledby="co-district-m-label co-district-m-value" {...aria("district")} onClick={() => setDistrictOpen(true)} aria-haspopup="dialog" className={`${input(errors.district)} flex items-center justify-between gap-2 text-left active:bg-blk-paper`}>
                <span id="co-district-m-value" className={`min-w-0 truncate ${f.district ? "" : "text-blk-ink/70"}`}>{f.district ? placeLabel(f.district, lang) : t("Select", "বাছুন")}</span>
                <Icon name="forward" size={18} className="shrink-0 text-blk-ink/70" />
              </button>
            </div>
            <label htmlFor="co-district" className={`${label} hidden small:inline`}>{t("District", "জেলা")}</label>
            <select id="co-district" {...aria("district")} value={f.district} onChange={(e) => { setAutoFrom(null); set("district")(e) }} className={`${input(errors.district)} hidden appearance-none small:block bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2214%22 height=%2214%22 viewBox=%220 0 24 24%22><path d=%22M6 9l6 6 6-6%22 fill=%22none%22 stroke=%22%230E281A%22 stroke-width=%223%22/></svg>')] bg-[right_16px_center] bg-no-repeat pr-10`} data-testid="shipping-city-input">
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
          {autoFrom && f.district === INSIDE_DHAKA && (
            <p className="col-span-2 -mt-1 flex flex-wrap items-center gap-x-2 text-[14px] text-blk-ink/80 motion-safe:animate-kc-fade-up" data-testid="district-auto">
              <Icon name="pin" size={16} className="shrink-0 text-blk-leaf" />
              <span>{t(`Dhaka City chosen from “${autoFrom}”.`, `“${autoFrom}” দেখে ঢাকা সিটি বেছে নেওয়া হলো।`)}</span>
              <button
                type="button"
                onClick={() => {
                  setAutoFrom(null)
                  const phoneBox = document.getElementById("co-district-m")
                  if (phoneBox && phoneBox.offsetParent !== null) setDistrictOpen(true)
                  else document.getElementById("co-district")?.focus()
                }}
                className="min-h-[44px] font-semibold text-blk-leaf underline underline-offset-4 small:min-h-0"
              >
                {t("Change", "বদলান")}
              </button>
            </p>
          )}

          {/* both delivery choices with their charge and arrival date, so the cost is no surprise: the district lights the one that applies */}
          <div className="col-span-2">
            <p className={`${label} mb-1.5`}>{t("Delivery charge and time", "ডেলিভারি চার্জ ও সময়")}</p>
            <div className="grid grid-cols-2 gap-2 small:gap-2.5" aria-live="polite">
              {([["inside", zones.inside, true], ["outside", zones.outside, false]] as const).map(([key, opt, inside]) => {
                if (!opt) return null
                const on = !!f.district && isInsideDhaka(f.district) === inside
                const dim = !!f.district && !on
                const amount = Number((opt as any).amount ?? 0)
                const days = inside ? SITE.delivery.insideDays : SITE.delivery.outsideDays
                return (
                  <div key={key} data-zone={key} data-on={on} className={`grid grid-cols-1 content-start gap-y-0.5 rounded-xl border-2 p-3 transition-all duration-300 small:flex small:gap-3 small:rounded-2xl small:border small:p-4 ${on ? "border-blk-green bg-blk-sage small:shadow-[0_0_0_1px_rgb(0,135,63)]" : "border-blk-ink/15 bg-white"} ${dim ? "opacity-55" : ""}`}>
                    <span className={`hidden h-9 w-9 shrink-0 items-center justify-center rounded-full small:flex ${on ? "bg-blk-green text-white" : "bg-blk-paper text-blk-ink/70"}`} aria-hidden><Icon name={on ? "check" : "truck"} size={18} /></span>
                    <span className="contents small:block small:min-w-0 small:flex-1">
                      <span className="block min-w-0 text-[16px] font-semibold leading-snug">{inside ? t("Inside Dhaka", "ঢাকার ভিতরে") : t("Outside Dhaka", "ঢাকার বাইরে")}</span>
                      <span className="order-last block text-[14px] leading-snug text-blk-ink/70 small:order-none" suppressHydrationWarning>{t(`Arrives ${arrival("en-GB", ...days)}`, `পৌঁছাবে ${arrival("bn-BD-u-nu-latn", ...days)}`)}</span>
                    </span>
                    <span className="shrink-0 text-[16px] font-bold tabular-nums" data-testid={on ? "delivery-option-price" : undefined}>
                      {amount === 0 ? <span className="rounded-full bg-blk-green px-3 py-1 text-[14px] text-white">{t("Free", "ফ্রি")}</span> : money(amount)}
                    </span>
                  </div>
                )
              })}
            </div>
            {!f.district && <p className="mt-2 text-[14px] text-blk-ink/70">{t("Picked for you once you choose a district.", "জেলা বাছলে সঠিকটি বেছে নেওয়া হবে।")}</p>}
          </div>

          {/* the usual notes riders hear: one tap writes the sentence into the rider note */}
          <div className="col-span-2">
            <p className={label}>{t("Note for the rider", "রাইডারের জন্য নোট")} <span className="font-normal text-blk-ink/70">{t("(optional)", "(না দিলেও চলবে)")}</span></p>
            <div className="-mx-3.5 mt-2 flex gap-2 overflow-x-auto px-3.5 [scrollbar-width:none] small:mx-0 small:flex-wrap small:overflow-visible small:px-0 [&::-webkit-scrollbar]:hidden">
              {NOTE_CHIPS(t).map((c) => {
                const on = f.note.includes(c)
                return (
                  <button key={c} type="button" aria-pressed={on} onClick={() => { setNoteOpen(true); toggleNote(c) }} className={`min-h-[44px] shrink-0 whitespace-nowrap rounded-full border px-4 text-[14px] font-semibold transition-colors active:opacity-70 small:min-h-[40px] ${on ? "border-blk-green bg-blk-sage text-blk-ink" : "border-blk-ink/20 bg-white text-blk-ink/80 small:hover:border-blk-ink/50"}`}>
                    {c}
                  </button>
                )
              })}
              {!noteOpen && (
                <button type="button" onClick={() => setNoteOpen(true)} className="inline-flex min-h-[44px] shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-3 text-[14px] font-semibold text-blk-leaf active:opacity-60 small:min-h-[40px]"><Icon name="plus" size={16} className="shrink-0" />{t("Write your own", "নিজে লিখুন")}</button>
              )}
            </div>
            {noteOpen && (
              <input id="co-note" aria-label={t("Note for the rider", "রাইডারের জন্য নোট")} maxLength={300} autoComplete="off" enterKeyHint="done" placeholder={t("e.g. Call before coming, 3rd floor", "যেমন আসার আগে ফোন দিন, 3 তলা")} value={f.note} onChange={set("note")} className={`${input()} mt-3 motion-safe:animate-kc-fade-up`} />
            )}
          </div>
        </div>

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

      </Section>

      <Section n={3} title={t("Payment", "পেমেন্ট")}>
        <div className="-mx-3.5 grid divide-y divide-blk-ink/10 small:mx-0 small:gap-3 small:divide-y-0" role="radiogroup" aria-label={t("Payment method", "পেমেন্টের উপায়")}>
          {known.map((id) => {
            const p = PAY[id]
            const on = provider === id
            return (
              <label key={id} className={`group relative flex min-h-[60px] cursor-pointer items-center gap-3 bg-white px-4 py-3 transition-all duration-300 active:bg-blk-paper small:gap-4 small:rounded-2xl small:border small:p-4 small:active:bg-white ${on ? "small:border-blk-green small:bg-blk-sage small:shadow-[0_0_0_1px_rgb(0,135,63)]" : "small:border-blk-ink/15 small:hover:border-blk-ink/40"}`} data-testid="radio-button">
                <input type="radio" name="provider" value={id} checked={on} onChange={() => setProvider(id)} className="peer sr-only" />
                <span className={`flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[8px] text-[24px] small:h-12 small:w-12 small:rounded-xl ${p.colour} transition-transform duration-300`} aria-hidden><Icon name={p.icon} size={18} className="small:hidden" /><Icon name={p.icon} size={22} className="hidden small:block" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold small:font-black">{p.title}</span>
                  <span className="block text-[14px] leading-snug text-blk-ink/70 small:leading-normal small:text-blk-ink/70">{p.sub}</span>
                </span>
                <span className={`flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border-2 transition-all small:h-6 small:w-6 ${on ? "border-blk-green bg-blk-green" : "border-blk-ink/25 bg-white"} peer-focus-visible:ring-4 peer-focus-visible:ring-blk-green/40`}>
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

      {/* phones: a promo code last, right above the total and the button, once the order itself is filled in; on computers it is in the
          order summary beside the form */}
      <div className="rounded-2xl bg-white p-3.5 small:hidden" data-testid="checkout-promo">
        <h2 className="mb-2 text-[16px] font-bold">{t("Promo code", "প্রোমো কোড")} <span className="font-normal text-blk-ink/70">{t("(if you have one)", "(থাকলে)")}</span></h2>
        <PromoCode cart={cart} embedded />
      </div>

      <label className="flex items-start gap-3 px-1 text-[14px] leading-snug text-blk-ink/80 small:px-0 small:leading-normal small:text-blk-ink">
        <input type="checkbox" checked={f.sms_ok} onChange={set("sms_ok")} className="mt-0.5 h-5 w-5 accent-[#00873F]" />
        <span>{t("Text me offers and a reminder if I leave items in my bag.", "অফার আর ব্যাগে পণ্য রয়ে গেলে মনে করিয়ে দিতে আমাকে SMS দিন।")} <span className="text-blk-ink/70">{t("(Order updates are always sent.)", "(অর্ডারের খবর সবসময় পাঠানো হয়।)")}</span></span>
      </label>

      {/* what the shopper wants to be sure of, and who to ask, right where the doubt comes */}
      <ul className="flex flex-wrap gap-x-4 gap-y-1.5 px-1 text-[14px] text-blk-ink/70 small:px-0" data-testid="checkout-trust">
        {[t("100% original products", "১০০% আসল পণ্য"), t("Cash on delivery", "ক্যাশ অন ডেলিভারি"), t(`${SITE.returns.returnDays}-day returns`, `${SITE.returns.returnDays} দিনে রিটার্ন`)].map((x) => (
          <li key={x} className="flex items-center gap-1.5"><Icon name="check" size={16} className="shrink-0 text-blk-leaf" />{x}</li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-2xl bg-blk-sage px-4 py-3 text-[14px]" data-testid="checkout-help">
        <p><span className="font-semibold">{t("Need help?", "সাহায্য লাগবে?")}</span> <span className="text-blk-ink/70">{lang === "bn" ? shop.hoursBn : shop.hours}</span></p>
        <p className="flex flex-wrap gap-x-4">
          <a href={`tel:${shop.phone}`} className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-blk-leaf small:min-h-0"><Icon name="phone" size={16} className="shrink-0" />{shop.phoneDisplay}</a>
          {shop.whatsapp && <a href={`https://wa.me/${shop.whatsapp}`} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center gap-1.5 font-semibold text-blk-leaf small:min-h-0"><Icon name="chat" size={16} className="shrink-0" />WhatsApp</a>}
        </p>
      </div>

      <p className="px-1 text-[14px] leading-snug text-blk-ink/70 small:hidden">
        {agree}
      </p>

      {/* phones: fixed action bar (total + button); desktop: in-flow button */}
      <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t border-blk-ink/10 bg-white/85 px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur-xl backdrop-saturate-150 small:static small:z-10 small:block small:border-0 small:bg-transparent small:p-0 small:backdrop-blur-none">
        <div className="shrink-0 small:hidden">
          <p className="text-[14px] leading-tight text-blk-ink/70">{t("Total", "মোট")}</p>
          <p key={shownTotal} className="text-[20px] font-extrabold leading-tight tabular-nums motion-safe:animate-kc-pop" data-testid="checkout-bar-total">{money(shownTotal)}</p>
          {/* until a district is chosen the total has no delivery charge in it: say so, so it does not jump later */}
          {!f.district && !cart.shipping_methods?.length && !deliveryIsFree(cart, freeOver) && <p className="text-[12px] font-semibold leading-tight text-blk-ink/70" data-testid="checkout-bar-plus-delivery">{t("+ delivery", "+ ডেলিভারি")}</p>}
          {saved > 0 && <p className="text-[12px] font-semibold leading-tight text-blk-leaf" data-testid="checkout-bar-saved">{t(`Saved ${money(saved)}`, `সাশ্রয় ${money(saved)}`)}</p>}
        </div>
        <button
          type="submit"
          disabled={pending || leaving}
          className="relative flex h-[50px] min-w-0 flex-1 items-center justify-center gap-2 overflow-hidden rounded-[14px] bg-blk-green text-[16px] font-semibold text-white transition-all active:scale-[0.98] disabled:cursor-wait disabled:opacity-80 small:h-16 small:w-full small:gap-3 small:rounded-2xl small:text-[20px] small:font-black small:shadow-[0_8px_20px_rgba(0,135,63,0.28)] small:hover:-translate-y-0.5 small:hover:brightness-105 small:active:translate-y-0 small:active:scale-[0.99] small:disabled:opacity-100"
          data-testid="submit-order-button"
        >
          {pending || leaving ? (
            <>
              <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-[3px] border-white/40 border-t-white" />
              <span className="truncate">{provider === "pp_system_default" ? t("Placing your order…", "অর্ডার হচ্ছে…") : t("Opening secure payment…", "পেমেন্ট পেজ খুলছে…")}</span>
            </>
          ) : (
            <>
              {/* phones: the action, with how it is paid on a second line (the total sits beside the button); computers: one line with the total */}
              <span className="flex min-w-0 flex-col items-center leading-tight small:flex-row small:gap-1.5">
                <span className="truncate">{cta}</span>
                {ctaSub && <span className="truncate text-[12px] font-medium small:text-[20px] small:font-black"><span className="hidden small:inline">· </span>{ctaSub}</span>}
              </span>
              <span key={shownTotal} className="hidden motion-safe:animate-kc-pop small:inline"><span className="mr-3">·</span>{money(shownTotal)}</span>
            </>
          )}
        </button>
        <p className="mt-2 hidden text-center text-[12px] text-blk-ink/70 small:block">
          {agree}
        </p>
      </div>

      <Sheet open={districtOpen} onClose={() => { setDistrictOpen(false); setDistrictQuery("") }} title={t("District", "জেলা")} typing>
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
  // One Tab stop for the whole list (roving tabindex): Tab enters the list at the chosen district (or the first), the arrow keys, Home and End
  // move inside it, Tab leaves it. With 64 buttons that were each a Tab stop a keyboard user needed up to 64 presses to get past the list.
  const listRef = useRef<HTMLDivElement>(null)
  const names = groups.flatMap((g) => g.districts)
  const [active, setActive] = useState<string | null>(null)
  const current = names.includes(active as string) ? (active as string) : names.includes(value) ? value : names[0]
  const move = (to: string | undefined) => {
    if (!to) return
    setActive(to)
    listRef.current?.querySelector<HTMLButtonElement>(`[data-district="${CSS.escape(to)}"]`)?.focus()
  }
  const onKeys = (e: React.KeyboardEvent) => {
    const i = names.indexOf(current)
    if (e.key === "ArrowDown") { e.preventDefault(); move(names[Math.min(names.length - 1, i + 1)]) }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (i <= 0) (e.currentTarget.closest("[data-district-sheet]")?.querySelector("input[type=search]") as HTMLInputElement | null)?.focus(); else move(names[i - 1]) }
    else if (e.key === "Home") { e.preventDefault(); move(names[0]) }
    else if (e.key === "End") { e.preventDefault(); move(names[names.length - 1]) }
  }
  return (
    <div data-district-sheet>
      <div className="sticky top-0 z-10 -mx-4 bg-white px-4 pb-3 pt-1">
        <label className="flex h-11 items-center gap-2 rounded-xl bg-blk-paper px-3 text-blk-ink/70 focus-within:ring-2 focus-within:ring-blk-ink">
          <Icon name="search" size={18} className="shrink-0" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); move(current) } }}
            placeholder={t("Search districts", "জেলা খুঁজুন")}
            aria-label={t("Search districts", "জেলা খুঁজুন")}
            autoComplete="off"
            enterKeyHint="search"
            className="h-full min-w-0 flex-1 bg-transparent text-[16px] text-blk-ink outline-none placeholder:text-blk-ink/70"
          />
        </label>
      </div>
      {groups.length === 0 && <p className="py-10 text-center text-[16px] text-blk-ink/70">{t(`No district matches “${query}”.`, `“${query}” নামে কোনো জেলা পাওয়া যায়নি।`)}</p>}
      <div ref={listRef} role="group" aria-label={t("Districts", "জেলা")} onKeyDown={onKeys} className="grid gap-5">
        {groups.map((g) => (
          <section key={g.division}>
            <h3 className="px-1 pb-1.5 text-[14px] font-semibold text-blk-ink/70">{g.division}</h3>
            <ul className="overflow-hidden rounded-xl bg-blk-paper">
              {g.districts.map((d) => {
                const on = d === value
                return (
                  <li key={d} className="[&+&]:border-t [&+&]:border-blk-ink/10">
                    <button type="button" data-district={d} tabIndex={d === current ? 0 : -1} onFocus={() => setActive(d)} onClick={() => onPick(d)} className="flex min-h-[48px] w-full items-center justify-between gap-3 px-4 text-left text-[16px] active:bg-blk-ink/5" aria-pressed={on}>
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
    <section className="rounded-2xl bg-white p-3.5 motion-safe:animate-kc-fade-up small:rounded-[22px] small:border small:border-blk-ink/15 small:p-7 small:shadow-[0_1px_2px_rgba(14,40,26,0.06),0_8px_24px_rgba(14,40,26,0.07)]" style={{ animationDelay: `${n * 80}ms` }}>
      <h2 className="mb-2 flex items-center gap-3 text-[16px] font-bold small:mb-4 small:text-[24px] small:font-black">
        <span className="hidden h-9 w-9 items-center justify-center rounded-full bg-blk-lime text-[16px] text-blk-ink small:flex">{n}</span>
        <span className="small:hidden">{phoneTitle || title}</span>
        <span className="hidden small:inline">{title}</span>
      </h2>
      {children}
    </section>
  )
}

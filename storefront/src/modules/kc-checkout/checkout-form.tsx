"use client"

import { chooseDelivery, placeKcOrder } from "@lib/data/checkout"
import { DIVISIONS, INSIDE_DHAKA, isInsideDhaka, normalizeBdPhone } from "@lib/util/bd-districts"
import { convertToLocale } from "@lib/util/money"
import { daysLabel, SITE } from "@lib/site"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon, type IconName } from "@modules/common/icons/kc-icons"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState, useTransition } from "react"

type Option = HttpTypes.StoreCartShippingOption
type Provider = { id: string }

const PAY: Record<string, { title: string; sub: string; icon: IconName; colour: string; cta: string }> = {
  pp_system_default: { title: "Cash on Delivery", sub: "Pay the rider in cash when your parcel arrives.", icon: "cash", colour: "bg-blk-sun", cta: "Place order" },
  pp_bkash_bkash: { title: "bKash", sub: "Pay now from your bKash account — fast & secure.", icon: "mobile", colour: "bg-[#E2136E] text-white", cta: "Pay with bKash" },
  pp_sslcommerz_sslcommerz: { title: "Card, Nagad, Rocket & more", sub: "Visa, Mastercard, Amex, Nagad, Rocket, net banking (SSLCommerz).", icon: "card", colour: "bg-blk-sky", cta: "Pay securely" },
}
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
    if (f.name.trim().length < 2) er.name = "Your name, please"
    if (!normalizeBdPhone(f.phone)) er.phone = "11-digit mobile number, e.g. 01712345678"
    if (f.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) er.email = "Check the email"
    if (!f.district) er.district = "Choose your district"
    if (f.address.trim().length < 5) er.address = "House, road and area"
    setErrors(er)
    const first = Object.keys(er)[0]
    if (first) document.getElementById(`co-${first}`)?.focus()
    return !first
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)
    if (!validate() || !option) return
    try {
      localStorage.setItem(SAVED, JSON.stringify({ name: f.name, phone: f.phone, email: f.email, district: f.district, area: f.area, address: f.address }))
    } catch {}
    start(async () => {
      const r = await placeKcOrder({ ...f, shipping_option_id: option.id, provider_id: provider, countryCode })
      if (!r.ok) {
        setFormError(r.error || "Something went wrong")
        if (r.field) setErrors((er) => ({ ...er, [r.field!]: r.error || "" }))
        return
      }
      setLeaving(true)
      if (r.external) window.location.href = r.redirect!
      else router.push(r.redirect!)
    })
  }

  const fee = option ? Number((option as any).amount ?? 0) : null
  const money = (n: number) => convertToLocale({ amount: n, currency_code: cart.currency_code })
  const input = (err?: string) =>
    `h-[52px] w-full rounded-2xl border-2 bg-white px-4 text-[16px] outline-none transition-all focus:shadow-[0_0_0_4px_rgba(0,146,69,0.22)] ${err ? "border-red-600 motion-safe:animate-kc-wiggle" : "border-blk-ink"}`
  const label = "text-[14px] font-bold"
  const err = (k: string) => (errors[k] ? <p className="mt-1 text-[13px] font-semibold text-red-700">{errors[k]}</p> : null)
  const cta = PAY[provider]?.cta || "Place order"

  return (
    <form onSubmit={submit} noValidate className="grid gap-6" aria-busy={pending}>
      {formError && (
        <div role="alert" className="flex items-start gap-3 rounded-3xl border-2 border-red-700 bg-red-50 p-4 text-[15px] font-semibold text-red-800 motion-safe:animate-kc-fade-up">
          <Icon name="alert" size={20} className="mt-0.5 shrink-0" />
          <span className="flex-1">{formError}</span>
          <button type="button" onClick={() => setFormError(null)} aria-label="Dismiss"><Icon name="x" size={18} /></button>
        </div>
      )}

      <Section n={1} title="Your details">
        <div className="grid gap-4 small:grid-cols-2">
          <div className="small:col-span-2">
            <label htmlFor="co-name" className={label}>Full name</label>
            <input id="co-name" autoComplete="name" value={f.name} onChange={set("name")} className={input(errors.name)} data-testid="shipping-first-name-input" />
            {err("name")}
          </div>
          <div>
            <label htmlFor="co-phone" className={label}>Mobile number</label>
            <input id="co-phone" inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" value={f.phone} onChange={set("phone")} className={input(errors.phone)} data-testid="shipping-phone-input" />
            {err("phone")}
          </div>
          <div>
            <label htmlFor="co-email" className={label}>Email <span className="font-normal text-blk-ink/50">(optional)</span></label>
            <input id="co-email" type="email" autoComplete="email" value={f.email} onChange={set("email")} className={input(errors.email)} data-testid="shipping-email-input" />
            {err("email")}
          </div>
        </div>
        <p className="mt-2 text-[13px] text-blk-ink/60">We&apos;ll text your order updates to this number.</p>
      </Section>

      <Section n={2} title="Delivery address">
        <div className="grid gap-4 small:grid-cols-2">
          <div>
            <label htmlFor="co-district" className={label}>District</label>
            <select id="co-district" value={f.district} onChange={set("district")} className={`${input(errors.district)} appearance-none bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 width=%2214%22 height=%2214%22 viewBox=%220 0 24 24%22><path d=%22M6 9l6 6 6-6%22 fill=%22none%22 stroke=%22%2310201A%22 stroke-width=%223%22/></svg>')] bg-[right_16px_center] bg-no-repeat pr-10`} data-testid="shipping-city-input">
              <option value="">Choose district…</option>
              <optgroup label="Inside Dhaka">
                <option value={INSIDE_DHAKA}>Dhaka City (inside Dhaka)</option>
              </optgroup>
              {DIVISIONS.map((d) => (
                <optgroup key={d.division} label={`${d.division} division`}>
                  {d.districts.map((x) => <option key={x} value={x}>{x}</option>)}
                </optgroup>
              ))}
            </select>
            {err("district")}
          </div>
          <div>
            <label htmlFor="co-area" className={label}>Area / Thana</label>
            <input id="co-area" placeholder={isInsideDhaka(f.district) ? "e.g. Dhanmondi, Mirpur 10" : "e.g. Sadar, Upazila"} value={f.area} onChange={set("area")} className={input()} />
          </div>
          <div className="small:col-span-2">
            <label htmlFor="co-address" className={label}>Full address</label>
            <textarea id="co-address" rows={2} autoComplete="street-address" placeholder="House, road, block, landmark" value={f.address} onChange={set("address")} className={`${input(errors.address)} h-auto py-3`} data-testid="shipping-address-input" />
            {err("address")}
          </div>
        </div>
        {!noteOpen ? (
          <button type="button" onClick={() => setNoteOpen(true)} className="mt-3 text-[14px] font-bold underline underline-offset-4">+ Add a note for the rider</button>
        ) : (
          <div className="mt-4 motion-safe:animate-kc-fade-up">
            <label htmlFor="co-note" className={label}>Note for the rider</label>
            <input id="co-note" maxLength={300} placeholder="e.g. Call before coming, 3rd floor" value={f.note} onChange={set("note")} className={input()} />
          </div>
        )}

        <div className={`mt-5 overflow-hidden rounded-3xl border-2 transition-all duration-500 ${option ? "border-blk-ink bg-blk-lime" : "border-dashed border-blk-ink/30 bg-blk-paper"}`} aria-live="polite">
          {option ? (
            <div key={option.id} className="flex items-center justify-between gap-3 p-4 motion-safe:animate-kc-fade-up">
              <div className="flex items-center gap-3">
                <span className="flex h-11 w-11 items-center justify-center rounded-full border-2 border-blk-ink bg-white text-[20px]" aria-hidden><Icon name="truck" size={20} /></span>
                <div>
                  <p className="text-[16px] font-black">{option.name}</p>
                  <p className="text-[13px] font-semibold text-blk-ink/70">{`Usually ${daysLabel(isInsideDhaka(f.district) ? SITE.delivery.insideDays : SITE.delivery.outsideDays)}`} · Cash, bKash or card</p>
                </div>
              </div>
              <p className="text-[18px] font-black" data-testid="delivery-option-price">{fee === 0 ? <span className="rounded-full bg-blk-green px-3 py-1 text-[14px] text-white">Free</span> : fee !== null ? money(fee) : ""}</p>
            </div>
          ) : (
            <p className="p-4 text-[14px] font-semibold text-blk-ink/60">Choose your district to see the delivery charge.</p>
          )}
        </div>
      </Section>

      <Section n={3} title="Payment">
        <div className="grid gap-3" role="radiogroup" aria-label="Payment method">
          {known.map((id) => {
            const p = PAY[id]
            const on = provider === id
            return (
              <label key={id} className={`group relative flex cursor-pointer items-center gap-4 rounded-3xl border-2 p-4 transition-all duration-300 ${on ? "border-blk-ink bg-white shadow-[5px_5px_0_rgb(var(--kc-shadow))] -translate-y-0.5" : "border-blk-ink/20 bg-white hover:border-blk-ink/60"}`} data-testid="radio-button">
                <input type="radio" name="provider" value={id} checked={on} onChange={() => setProvider(id)} className="peer sr-only" />
                <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border-2 border-blk-ink text-[22px] ${p.colour} transition-transform duration-300 ${on ? "-rotate-6 scale-110" : ""}`} aria-hidden><Icon name={p.icon} size={22} /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-black">{p.title}</span>
                  <span className="block text-[13px] text-blk-ink/65">{p.sub}</span>
                </span>
                <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-blk-ink transition-all ${on ? "bg-blk-green" : "bg-white"} peer-focus-visible:ring-4 peer-focus-visible:ring-blk-green/40`}>
                  {on && <span className="h-2.5 w-2.5 rounded-full bg-white motion-safe:animate-kc-pop" />}
                </span>
              </label>
            )
          })}
        </div>
        {provider !== "pp_system_default" && (
          <p className="mt-3 flex items-center gap-2 text-[13px] font-semibold text-blk-ink/65 motion-safe:animate-kc-fade-up"><Icon name="lock" size={16} className="shrink-0" />You&apos;ll finish paying on the secure {PAY[provider]?.title.split(",")[0]} page, then come straight back here.</p>
        )}
      </Section>

      <label className="flex items-start gap-3 text-[14px]">
        <input type="checkbox" checked={f.sms_ok} onChange={set("sms_ok")} className="mt-0.5 h-5 w-5 accent-[#009245]" />
        <span>Text me offers and a reminder if I leave items in my bag. <span className="text-blk-ink/50">(Order updates are always sent.)</span></span>
      </label>

      <div className="sticky bottom-0 z-10 -mx-4 border-t-2 border-blk-ink bg-white/95 px-4 pb-[max(env(safe-area-inset-bottom),12px)] pt-3 backdrop-blur small:static small:mx-0 small:border-0 small:bg-transparent small:p-0">
        <button
          type="submit"
          disabled={pending || leaving}
          className="relative flex h-16 w-full items-center justify-center gap-3 overflow-hidden rounded-full border-2 border-blk-ink bg-blk-green text-[19px] font-black text-white shadow-[5px_5px_0_rgb(var(--kc-shadow))] transition-all hover:-translate-y-0.5 hover:bg-blk-ink active:translate-y-0.5 active:shadow-none disabled:cursor-wait"
          data-testid="submit-order-button"
        >
          {pending || leaving ? (
            <>
              <span className="h-5 w-5 animate-spin rounded-full border-[3px] border-white/40 border-t-white" />
              {provider === "pp_system_default" ? "Placing your order…" : "Opening secure payment…"}
            </>
          ) : (
            <>
              {cta} · <span key={Number(cart.total)} className="motion-safe:animate-kc-pop">{money(Number(cart.total))}</span>
            </>
          )}
        </button>
        <p className="mt-2 text-center text-[12px] text-blk-ink/55">
          By placing your order you agree to our <LocalizedClientLink href="/terms" className="underline">terms</LocalizedClientLink> and{" "}
          <LocalizedClientLink href="/returns" className="underline">return policy</LocalizedClientLink>.
        </p>
      </div>
    </form>
  )
}

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[28px] border-2 border-blk-ink bg-white p-5 small:p-7 motion-safe:animate-kc-fade-up" style={{ animationDelay: `${n * 80}ms` }}>
      <h2 className="mb-4 flex items-center gap-3 text-[22px] font-black">
        <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime text-[16px]">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  )
}

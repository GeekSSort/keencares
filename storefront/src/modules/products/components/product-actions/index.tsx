"use client"

import { productItem } from "@lib/tracking/item"
import { lastList, trackAdded } from "@lib/tracking/dom"
import { CURRENCY } from "@lib/tracking/events"
import { markBuyNow, track } from "@lib/tracking/track"
import { believableWas } from "@lib/util/old-price"
import { useShop } from "@modules/common/components/shop-details"
import { addToCart } from "@lib/data/cart"
import { must } from "@lib/util/must"
import { trackBag } from "@lib/util/bag-store"
import { createStockAlert } from "@lib/data/pdp"
import { useT } from "@lib/i18n/client"
import { DELIVERY_BASE, SITE, returnsShort } from "@lib/site"
import { flyToCart } from "@lib/util/fly-to-cart"
import { getProductPrice } from "@lib/util/get-product-price"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import { Icon } from "@modules/common/icons/kc-icons"
import OptionSelect from "@modules/products/components/product-actions/option-select"
import { useParams, usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState, useTransition } from "react"
import ProductPrice from "../product-price"
import DesktopBuyBar from "./desktop-buy-bar"
import MobileBuyBar from "./mobile-buy-bar"
import { publicPath } from "@lib/util/country-path"
import type { DeliveryRules } from "@lib/util/delivery"
import dynamic from "next/dynamic"

// the one-sheet order for phones; its code is fetched only when Buy now is tapped
const QuickOrderSheet = dynamic(() => import("./quick-order-sheet"), { ssr: false })

type ProductActionsProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  disabled?: boolean
  /** the owner's "Choose a pack" settings (Settings > Store > Product page); none = on, with 1, 2 and 3 */
  packs?: { on: boolean; options: number[] }
  /** the delivery charges (`getDeliveryRules()`), for the quick-order sheet's total; the built-in ones while the page is still loading */
  rules?: DeliveryRules
}

/** two option maps (option id to chosen value) hold the same choices; flat string maps, so no deep-equal library is needed (lodash does not tree-shake) */
const sameOptions = (a: Record<string, string | undefined>, b: Record<string, string | undefined>) => {
  const ka = Object.keys(a)
  return ka.length === Object.keys(b).length && ka.every((k) => a[k] === b[k])
}

const optionsAsKeymap = (variantOptions: HttpTypes.StoreProductVariant["options"]) =>
  variantOptions?.reduce((acc: Record<string, string>, o: any) => {
    acc[o.option_id] = o.value
    return acc
  }, {})

const SUPPORT_PHONE = process.env.NEXT_PUBLIC_SUPPORT_PHONE || ""

export default function ProductActions({ product, disabled, packs, rules = DELIVERY_BASE }: ProductActionsProps) {
  const t = useT()
  const shop = useShop()
  const WHATSAPP = shop.whatsapp
  // the "call us" button shows only where the server asks for it; a number typed in the admin wins over the server's
  const PHONE = SUPPORT_PHONE && (shop.ownPhone ? shop.phone : SUPPORT_PHONE)
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const countryCode = useParams().countryCode as string

  // a product with one variant starts with it chosen, so the first paint already says "Add to bag" (it used to say a greyed "Choose an option" until the effect below ran)
  const [options, setOptions] = useState<Record<string, string | undefined>>(() =>
    product.variants?.length === 1 ? optionsAsKeymap(product.variants[0].options) ?? {} : {}
  )
  const [qty, setQty] = useState(1)
  const [adding, setAdding] = useState<"cart" | "buy" | null>(null)
  const [added, setAdded] = useState(false)
  // which variant (at which quantity) this page has already put in the bag, so Buy now right after Add to bag does not add it twice
  const inBag = useRef<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  // Buy now on a phone opens the quick-order sheet; it stays mounted once opened, so closing it keeps what was typed
  const [quick, setQuick] = useState<"never" | "open" | "closed">("never")
  const restricted = product.metadata?.kc_restricted === true || product.metadata?.kc_restricted === "true"

  useEffect(() => {
    if (product.variants?.length === 1) setOptions(optionsAsKeymap(product.variants[0].options) ?? {})
  }, [product.variants])

  const selectedVariant = useMemo(
    () => product.variants?.find((v) => {
      const o = optionsAsKeymap(v.options)
      return !!o && sameOptions(o, options)
    }),
    [product.variants, options]
  )
  const isValidVariant = !!selectedVariant

  // A product with one version has nothing to choose, so its address is left alone: writing ?v_id= made Next draw the whole page
  // again on the server right after it opened (0.8 s and 45 KB on a phone, measured 16 Dec 2026), and a link shared from there carried a
  // query string, which Cloudflare never keeps a copy of.
  const manyVersions = (product.variants?.length ?? 0) > 1
  useEffect(() => {
    if (!manyVersions) return
    const params = new URLSearchParams(searchParams.toString())
    const value = isValidVariant ? selectedVariant?.id : null
    if (params.get("v_id") === value) return
    if (value) params.set("v_id", value)
    else params.delete("v_id")
    router.replace(pathname + "?" + params.toString(), { scroll: false })
  }, [selectedVariant, isValidVariant, manyVersions])

  const stock = useMemo(() => {
    const v: any = selectedVariant
    if (!v) return { inStock: false, left: null as number | null }
    if (!v.manage_inventory || v.allow_backorder) return { inStock: true, left: null }
    const left = Number(v.inventory_quantity || 0)
    return { inStock: left > 0, left }
  }, [selectedVariant])
  const maxQty = stock.left ?? 20
  useEffect(() => setQty((q) => Math.min(Math.max(1, q), Math.max(1, maxQty))), [maxQty])

  // view_item when the page shows the product, and again when another variant is chosen (plan 8.5)
  useEffect(() => {
    // the Suspense stand-in (disabled) is not the page the shopper sees
    if (disabled || !selectedVariant?.id) return
    // a tick later and called off on unmount, so React's development double run sends it once
    const t = setTimeout(() => {
      const item = productItem(product as any, { variantId: selectedVariant.id, list: lastList() })
      if (item) track("view_item", { ecommerce: { currency: CURRENCY, value: item.price, items: [item] } })
    }, 0)
    return () => clearTimeout(t)
  }, [selectedVariant?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const actionsRef = useRef<HTMLDivElement>(null)
  const [pageUrl, setPageUrl] = useState("")
  useEffect(() => setPageUrl(window.location.href.split("?")[0]), [])

  const add = async (mode: "cart" | "buy") => {
    if (!selectedVariant?.id) return
    setError(null)
    setAdding(mode)
    try {
      const key = `${selectedVariant.id}:${qty}`
      if (!(mode === "buy" && inBag.current === key)) {
        await trackBag(qty, () => must(addToCart({ variantId: selectedVariant.id, quantity: qty, countryCode, quiet: mode === "cart" })), {
          kind: "add",
          line: { variantId: selectedVariant.id, title: product.title, thumbnail: product.thumbnail, quantity: qty },
        })
        inBag.current = key
        const item = productItem(product as any, { variantId: selectedVariant.id, quantity: qty, list: lastList() })
        if (item) trackAdded([item], mode === "buy" ? "buy_now" : "pdp")
      }
      if (mode === "buy") markBuyNow()
      // the photo flies only once the bag really has it (the analytics "add to cart" listens to that animation's event)
      if (mode === "cart") flyToCart(document.querySelector("[aria-roledescription=carousel] img") as HTMLImageElement | null)
      if (mode === "buy") {
        router.push(publicPath(String(countryCode), "/checkout?step=address"))
        return
      }
      setAdded(true)
      setTimeout(() => setAdded(false), 1800)
    } catch (e: any) {
      setError(e?.message || t("Couldn't add to bag. Please try again.", "ব্যাগে যোগ করা যায়নি। আবার চেষ্টা করুন।"))
    } finally {
      setAdding(null)
    }
  }

  const price = getProductPrice({ product, variantId: selectedVariant?.id })
  const current = price.variantPrice || price.cheapestPrice
  const waText = encodeURIComponent(
    `Hi KeenCares, I want to order: ${product.title}${selectedVariant?.title && selectedVariant.title !== "Default" ? ` (${selectedVariant.title})` : ""} × ${qty}\n${pageUrl}`
  )
  const canBuy = stock.inStock && isValidVariant && !disabled && !restricted
  const mrp = believableWas(product.metadata?.kc_mrp as number | undefined, current?.calculated_price_number) || 0
  const wasText = !current
    ? null
    : current.price_type === "sale"
      ? current.original_price
      : mrp > current.calculated_price_number
        ? convertToLocale({ amount: mrp, currency_code: current.currency_code })
        : null
  /** phones: bring a section into view under the floating top bar */
  const reveal = (id: string, focus?: string) => {
    const el = document.getElementById(id)
    if (!el) return
    el.scrollIntoView({ behavior: "smooth", block: "center" })
    if (focus) setTimeout(() => el.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true }), 400)
  }

  return (
    <div className="flex flex-col gap-y-5" ref={actionsRef}>
      {(product.variants?.length ?? 0) > 1 && (
        <div id="kc-options" className="-order-1 flex scroll-mt-24 flex-col gap-y-4 small:order-none">
          {(product.options || []).map((option) => (
            <OptionSelect
              key={option.id}
              option={option}
              current={options[option.id]}
              updateOption={(id, value) => setOptions((p) => ({ ...p, [id]: value }))}
              title={option.title ?? ""}
              data-testid="product-options"
              disabled={!!disabled || !!adding}
            />
          ))}
        </div>
      )}

      <div className="-order-2 max-small:text-center small:order-none">
        <ProductPrice product={product} variant={selectedVariant} mrp={Number(product.metadata?.kc_mrp) || undefined} />
        <StockLine known={isValidVariant} inStock={stock.inStock} left={stock.left} />
        {!restricted && (
          <p className="mt-1.5 text-[14px] leading-snug text-blk-ink/70">
            {t(
              `Cash on delivery. Open the parcel before you pay. Returns: ${returnsShort("en")}.`,
              `ক্যাশ অন ডেলিভারি। পার্সেল খুলে দেখে টাকা দিন। রিটার্ন: ${returnsShort("bn")}।`
            )}
          </p>
        )}
      </div>

      {!restricted && canBuy && packs?.on !== false && (
        <PackPicker qty={qty} setQty={setQty} max={maxQty} options={packs?.options ?? [1, 2, 3]} unit={current?.calculated_price_number} currency={current?.currency_code} sub={String(product.metadata?.kc_net_qty || "")} />
      )}

      {restricted ? (
        <div className="rounded-3xl border-2 border-blk-ink bg-blk-lime p-5">
          <p className="text-[16px] font-black">{t("Prescription medicine", "প্রেসক্রিপশনের ওষুধ")}</p>
          <p className="mt-1 text-[16px] text-blk-ink/80">
            {t(
              "This item can't be ordered online. Talk to our pharmacist and we'll help you with a valid prescription.",
              "এটি অনলাইনে অর্ডার করা যায় না। আমাদের ফার্মাসিস্টের সাথে কথা বলুন, প্রেসক্রিপশন থাকলে আমরা সাহায্য করব।"
            )}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {PHONE && <a href={`tel:${PHONE}`} className="inline-flex h-11 items-center rounded-full border-2 border-blk-ink bg-white px-5 font-bold">{t(`Call ${PHONE}`, `কল করুন ${PHONE}`)}</a>}
            {WHATSAPP && <a href={`https://wa.me/${WHATSAPP}?text=${waText}`} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center rounded-full border-2 border-blk-ink bg-[#25D366] px-5 font-bold">{t("WhatsApp us", "হোয়াটসঅ্যাপ করুন")}</a>}
          </div>
        </div>
      ) : isValidVariant && !stock.inStock ? (
        <NotifyMe productId={product.id} variantId={selectedVariant?.id} />
      ) : (
        <>
          {/* phones: compact grouped rows — the buy buttons live in the sticky bar */}
          <div className="overflow-hidden rounded-2xl bg-blk-paper small:hidden">
            <div className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-2">
              <span className="text-[16px]">{t("Quantity", "পরিমাণ")}</span>
              <QtyStepper value={qty} max={maxQty} onChange={setQty} disabled={!canBuy} compact />
            </div>
            {WHATSAPP && (
              <a
                href={`https://wa.me/${WHATSAPP}?text=${waText}`}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[52px] items-center gap-3 border-t border-blk-ink/10 px-4 py-2 transition-colors active:bg-blk-ink/5"
              >
                <WhatsAppIcon size={22} />
                <span className="flex-1 text-[16px]">{t("Order on WhatsApp", "হোয়াটসঅ্যাপে অর্ডার করুন")}</span>
                <Icon name="forward" size={18} className="shrink-0 text-blk-ink/70" />
              </a>
            )}
          </div>
          <div className="hidden gap-3 small:flex">
            <QtyStepper value={qty} max={maxQty} onChange={setQty} disabled={!canBuy} />
            <button
              onClick={() => add("cart")}
              disabled={!canBuy || !!adding}
              data-testid="add-product-button"
              className="relative h-14 flex-1 overflow-hidden rounded-full border-2 border-blk-ink bg-blk-ink text-[16px] font-bold text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-blk-green active:translate-y-0.5 active:shadow-none disabled:opacity-50 disabled:hover:translate-y-0"
            >
              <span className={`flex items-center justify-center gap-2 transition-transform duration-300 ${added ? "-translate-y-12" : ""}`}>
                {adding === "cart" ? <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" /> : null}
                {!isValidVariant ? t("Choose an option", "একটি অপশন বেছে নিন") : t("Add to bag", "ব্যাগে যোগ করুন")}
              </span>
              <span className={`absolute inset-0 flex items-center justify-center gap-2 bg-blk-green transition-transform duration-300 ${added ? "translate-y-0" : "translate-y-14"}`}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden><path d="m5 12 5 5 9-10" /></svg>
                {t("Added to bag", "ব্যাগে যোগ হয়েছে")}
              </span>
            </button>
          </div>
          <button
            onClick={() => add("buy")}
            disabled={!canBuy || !!adding}
            className="-mt-2 hidden h-14 rounded-full border-2 border-blk-ink bg-blk-lime small:block text-[16px] font-black text-blk-ink transition-all duration-300 hover:-translate-y-0.5 active:translate-y-0.5 active:shadow-none disabled:opacity-50"
          >
            {adding === "buy" ? t("Taking you to checkout…", "চেকআউটে নেওয়া হচ্ছে…") : `${t("Buy now", "এখনই কিনুন")}${current ? ` - ${formatTotal(current.calculated_price_number * qty, current.currency_code)}` : ""}`}
          </button>
          {WHATSAPP && (
            <a
              href={`https://wa.me/${WHATSAPP}?text=${waText}`}
              target="_blank"
              rel="noreferrer"
              className="-mt-2 hidden h-12 items-center justify-center gap-2 rounded-full border-2 border-blk-ink/15 small:inline-flex text-[16px] font-bold text-blk-ink transition-colors hover:border-[#25D366] hover:bg-[#25D366]/10"
            >
              <WhatsAppIcon /> {t("Order on WhatsApp", "হোয়াটসঅ্যাপে অর্ডার করুন")}
            </a>
          )}
          {error && <p role="alert" className="-mt-2 text-[14px] font-semibold text-red-700">{error}</p>}
        </>
      )}

      {canBuy && (
        <DesktopBuyBar
          watch={() => actionsRef.current?.querySelector('[data-testid="add-product-button"]') ?? null}
          image={product.thumbnail}
          title={product.title}
          price={current?.calculated_price}
          was={wasText}
          busy={adding}
          added={added}
          onAdd={() => add("cart")}
          onBuy={() => add("buy")}
        />
      )}
      <MobileBuyBar
        price={current?.calculated_price}
        was={wasText}
        mode={restricted ? "restricted" : !isValidVariant && !disabled ? "choose" : isValidVariant && !stock.inStock ? "notify" : "buy"}
        canBuy={canBuy}
        busy={adding}
        added={added}
        phone={PHONE}
        whatsapp={WHATSAPP ? `https://wa.me/${WHATSAPP}?text=${waText}` : undefined}
        onAdd={() => add("cart")}
        onBuy={() => (selectedVariant?.id && current ? setQuick("open") : add("buy"))}
        onChoose={() => reveal("kc-options")}
        onNotify={() => reveal("kc-notify", "input")}
      />
      {quick !== "never" && selectedVariant?.id && current && (
        <QuickOrderSheet
          open={quick === "open"}
          onClose={() => setQuick("closed")}
          title={product.title ?? ""}
          thumbnail={product.thumbnail}
          variantLabel={manyVersions ? selectedVariant.title : null}
          productId={product.id}
          trackItem={selectedVariant?.id ? productItem(product as any, { variantId: selectedVariant.id, list: lastList() }) : null}
          variantId={selectedVariant.id}
          qty={qty}
          setQty={setQty}
          max={maxQty}
          unit={current.calculated_price_number}
          currency={current.currency_code}
          rules={rules}
          onFullCheckout={() => {
            setQuick("closed")
            add("buy")
          }}
        />
      )}
    </div>
  )
}

const formatTotal = (n: number, currency: string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: currency.toUpperCase(), maximumFractionDigits: 0 }).format(n).replace("BDT", "৳").replace(/\s/g, "")

/**
 * "Choose a pack": 1, 2 or 3 packs as radio rows that set the quantity and show the total. There is no "save" label and no "best value" tag
 * on purpose: the shop has no pack discount yet, so the rows promise nothing but the plain total (a saving would need a pricing rule in the cart).
 */
function PackPicker({ qty, setQty, max, options, unit, currency, sub }: { qty: number; setQty: (n: number) => void; max: number; options: number[]; unit?: number; currency?: string; sub: string }) {
  const t = useT()
  if (!unit || !currency) return null
  // only the counts the shop has in stock, and a picker of a single choice is no picker
  const opts = options.filter((n) => n <= max)
  if (opts.length < 2) return null
  return (
    <fieldset className="grid gap-2.5" data-testid="pack-picker">
      <legend className="mb-2.5 text-[18px] font-bold">{t("Choose a pack", "প্যাক বেছে নিন")}</legend>
      {opts.map((n) => (
        <label key={n} className={`grid cursor-pointer grid-cols-[auto_1fr_auto] items-center gap-3.5 rounded-[18px] border-2 px-4 py-3.5 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-blk-green ${qty === n ? "border-blk-ink bg-blk-sage" : "border-blk-ink/15 bg-white"}`}>
          <input type="radio" name="kc-pack" checked={qty === n} onChange={() => setQty(n)} className="h-5 w-5 accent-[#00873F]" />
          <span className="min-w-0">
            <b className="block text-[16px]">{n === 1 ? t("1 pack", "1 প্যাক") : t(`${n} packs`, `${n} প্যাক`)}</b>
            {sub && <small className="block text-[14px] text-blk-ink/70">{n > 1 ? `${n} × ` : ""}{sub}</small>}
          </span>
          <span className="font-bold tabular-nums">{formatTotal(unit * n, currency)}</span>
        </label>
      ))}
    </fieldset>
  )
}

function StockLine({ known, inStock, left }: { known: boolean; inStock: boolean; left: number | null }) {
  const t = useT()
  if (!known) return null
  const low = inStock && left !== null && left <= 5
  return (
    <p className="mt-2 flex items-center gap-2 text-[14px] font-bold max-small:justify-center">
      <span className={`relative flex h-2.5 w-2.5`}>
        <span className={`absolute inline-flex h-full w-full rounded-full opacity-60 motion-safe:animate-ping ${inStock ? (low ? "bg-amber-500" : "bg-blk-green") : "bg-red-500"}`} />
        <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${inStock ? (low ? "bg-amber-500" : "bg-blk-green") : "bg-red-500"}`} />
      </span>
      {!inStock ? t("Out of stock", "স্টক শেষ") : low ? t(`Only ${left} left - order soon`, `মাত্র ${left}টি আছে, তাড়াতাড়ি অর্ডার করুন`) : t("In stock, ready to ship", "স্টকে আছে, পাঠানোর জন্য প্রস্তুত")}
    </p>
  )
}

function QtyStepper({ value, max, onChange, disabled, compact }: { value: number; max: number; onChange: (n: number) => void; disabled?: boolean; compact?: boolean }) {
  const t = useT()
  const less = t("One less", "একটি কমান")
  const more = t("One more", "একটি বাড়ান")
  if (compact) {
    const b = "flex h-full w-11 items-center justify-center text-blk-ink transition-colors active:bg-blk-ink/10 disabled:opacity-30"
    return (
      <div className="flex h-11 items-center overflow-hidden rounded-full bg-white" role="group" aria-label={t("Quantity", "পরিমাণ")}>
        <button type="button" className={b} onClick={() => onChange(value - 1)} disabled={disabled || value <= 1} aria-label={less}>
          <Icon name="minus" size={18} />
        </button>
        <span key={value} className="w-7 text-center text-[16px] font-bold tabular-nums motion-safe:animate-kc-pop" aria-live="polite">{value}</span>
        <button type="button" className={b} onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label={more}>
          <Icon name="plus" size={18} />
        </button>
      </div>
    )
  }
  const btn = "flex h-full w-11 items-center justify-center text-[24px] font-bold transition-colors hover:bg-blk-lime disabled:opacity-30 disabled:hover:bg-transparent"
  return (
    <div className="flex h-14 items-center overflow-hidden rounded-full border-2 border-blk-ink bg-white" role="group" aria-label={t("Quantity", "পরিমাণ")}>
      <button type="button" className={btn} onClick={() => onChange(value - 1)} disabled={disabled || value <= 1} aria-label={less}>−</button>
      <span key={value} className="w-8 text-center text-[18px] font-black tabular-nums motion-safe:animate-kc-pop" aria-live="polite">{value}</span>
      <button type="button" className={btn} onClick={() => onChange(value + 1)} disabled={disabled || value >= max} aria-label={more}>+</button>
    </div>
  )
}

function NotifyMe({ productId, variantId }: { productId: string; variantId?: string }) {
  const [phone, setPhone] = useState("")
  const [state, setState] = useState<"idle" | "done" | "error">("idle")
  const [msg, setMsg] = useState("")
  const [pending, start] = useTransition()
  const t = useT()
  if (state === "done") {
    return (
      <div className="rounded-3xl border-2 border-blk-ink bg-blk-lime p-5 motion-safe:animate-kc-pop">
        <p className="inline-flex items-center gap-1.5 text-[16px] font-black">{t("You're on the list", "আপনার নম্বর নেওয়া হয়েছে")} <Icon name="check" size={18} className="shrink-0" /></p>
        <p className="text-[16px]">{t("We'll SMS you the moment it's back.", "স্টকে এলেই আপনাকে SMS করব।")}</p>
      </div>
    )
  }
  return (
    <form
      id="kc-notify"
      className="scroll-mt-24 rounded-3xl border-2 border-blk-ink bg-blk-paper p-5"
      onSubmit={(e) => {
        e.preventDefault()
        start(async () => {
          const r = await createStockAlert({ product_id: productId, variant_id: variantId, phone })
          setState(r.ok ? "done" : "error")
          setMsg(r.error || "")
        })
      }}
    >
      <p className="text-[16px] font-black">{t("Sold out for now", "এখন স্টক শেষ")}</p>
      <p className="text-[16px] text-blk-ink/80">{t("Get an SMS when it's back in stock.", "স্টকে এলে SMS পাবেন।")}</p>
      <div className="mt-3 flex gap-2">
        <input
          required
          inputMode="tel"
          placeholder="01XXXXXXXXX"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="h-12 min-w-0 flex-1 rounded-full border-2 border-blk-ink bg-white px-4 text-[16px] outline-none focus:ring-4 focus:ring-blk-ink/10"
          aria-label={t("Mobile number", "মোবাইল নম্বর")}
        />
        <button disabled={pending} className="h-12 rounded-full border-2 border-blk-ink bg-blk-ink px-5 font-bold text-white disabled:opacity-60">
          {pending ? "…" : t("Notify me", "জানান")}
        </button>
      </div>
      {state === "error" && <p className="mt-2 text-[14px] font-semibold text-red-700">{msg}</p>}
    </form>
  )
}

export const WhatsAppIcon = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <path fill="#25D366" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Z" />
    <path fill="#fff" d="M8.8 7.3c-.2-.5-.4-.5-.6-.5h-.5c-.2 0-.5.1-.7.3-.3.3-.9.9-.9 2.2s.9 2.5 1 2.7c.1.2 1.8 2.9 4.5 4 2.2.9 2.7.7 3.2.6.5 0 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.5-.3l-1.7-.8c-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1-.3-.1-1.1-.4-2-1.3-.8-.7-1.3-1.5-1.4-1.8-.2-.3 0-.4.1-.5l.4-.5.3-.4v-.5l-.8-1.9Z" />
  </svg>
)

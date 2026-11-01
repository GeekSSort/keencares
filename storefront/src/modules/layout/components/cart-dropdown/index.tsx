"use client"

import { useT } from "@lib/i18n/client"
import { shelfSubtotal } from "@lib/util/tax"

import { itemCount } from "@lib/util/cart-groups"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import CartLines from "@modules/kc-cart/cart-lines"
import FreeDeliveryBar from "@modules/kc-cart/free-delivery-bar"
import { BagIcon, Icon } from "@modules/common/icons/kc-icons"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useParams, usePathname, useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { publicPath } from "@lib/util/country-path"

/** The drawer is desktop-only: on phones the Bag tab goes to /cart instead. */
const isPhone = () => typeof window !== "undefined" && !window.matchMedia("(min-width: 1024px)").matches

/** Header bag button + slide-in cart drawer. Opens by itself when something is added. */
const CartDropdown = ({ cart }: { cart?: HttpTypes.StoreCart | null }) => {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [mounted, setMounted] = useState(false)
  const [bump, setBump] = useState(0)
  const pathname = usePathname()
  const router = useRouter()
  const { countryCode } = useParams() as { countryCode: string }
  const total = itemCount(cart)
  const prev = useRef(total)
  const closeBtn = useRef<HTMLButtonElement>(null)
  const onCheckout = pathname.includes("/checkout") || pathname.endsWith("/cart")

  useEffect(() => setMounted(true), [])
  useEffect(() => {
    const onBump = () => setBump((n) => n + 1)
    const onOpen = () => !isPhone() && setOpen(true)
    window.addEventListener("kc:cart-bump", onBump)
    window.addEventListener("kc:open-bag", onOpen)
    return () => {
      window.removeEventListener("kc:cart-bump", onBump)
      window.removeEventListener("kc:open-bag", onOpen)
    }
  }, [])
  // swipe the sheet down to close (phones)
  const drag = useRef<{ y: number; dy: number } | null>(null)
  const sheet = useRef<HTMLElement>(null)
  // pop the drawer open when the count goes up (not on cart/checkout pages)
  useEffect(() => {
    if (total > prev.current && !onCheckout) setTimeout(() => !isPhone() && setOpen(true), 650)
    prev.current = total
  }, [total, onCheckout])
  useEffect(() => setOpen(false), [pathname])
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false)
    document.addEventListener("keydown", k)
    document.body.style.overflow = "hidden"
    closeBtn.current?.focus()
    return () => {
      document.removeEventListener("keydown", k)
      document.body.style.overflow = ""
    }
  }, [open])

  const subtotal = shelfSubtotal(cart)
  const currency = cart?.currency_code || "bdt"

  return (
    <>
      <button
        type="button"
        onClick={() => (onCheckout || isPhone() ? router.push(publicPath(String(countryCode), "/cart")) : setOpen(true))}
        className="relative flex h-11 items-center gap-x-2 rounded-full bg-blk-ink pl-3.5 pr-4 text-[16px] font-semibold text-white transition-colors hover:bg-blk-green"
        data-testid="nav-cart-link"
        data-cart-target
        aria-haspopup="dialog"
      >
        {/* the name is the visible text ("Bag 2") plus a hidden "items", so voice control can say what it sees */}
        <span key={`bump-${bump}`} aria-hidden className={bump ? "motion-safe:animate-kc-bump" : undefined}>
          <BagIcon size={20} />
        </span>
        <span className="sr-only small:not-sr-only">{t("Bag", "ব্যাগ")}</span>{" "}
        <span key={`count-${total}`} className="min-w-[22px] h-[22px] rounded-full bg-blk-lime px-1.5 text-center text-[12px] leading-[22px] font-bold text-blk-ink motion-safe:animate-kc-pop">
          {total}
        </span>
        <span className="sr-only">{" "}{t(total === 1 ? "item" : "items", "টি পণ্য")}</span>
      </button>

      {mounted && open && !isPhone() &&
        createPortal(
          <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label={t("Your bag", "আপনার ব্যাগ")} data-testid="nav-cart-dropdown">
            <div className="absolute inset-0 bg-[#0A110D]/50 motion-safe:animate-[kc-fade-up_.25s_ease-out]" onClick={() => setOpen(false)} />
            <aside
              ref={sheet}
              className="absolute inset-x-0 bottom-0 flex max-h-[90dvh] flex-col overflow-hidden rounded-t-[28px] border-t-2 border-blk-ink bg-white shadow-2xl transition-transform duration-200 motion-safe:animate-[kc-sheet-up_.45s_cubic-bezier(.2,.9,.25,1)] small:inset-x-auto small:inset-y-0 small:right-0 small:max-h-none small:w-full small:max-w-[440px] small:rounded-none small:border-l-2 small:border-t-0 small:motion-safe:animate-[kc-slide-in-right_.45s_cubic-bezier(.2,.9,.25,1)]"
            >
              <div
                className="flex justify-center bg-blk-green pt-2.5 small:hidden"
                onTouchStart={(e) => (drag.current = { y: e.touches[0].clientY, dy: 0 })}
                onTouchMove={(e) => {
                  if (!drag.current || !sheet.current) return
                  drag.current.dy = Math.max(0, e.touches[0].clientY - drag.current.y)
                  sheet.current.style.transform = `translateY(${drag.current.dy}px)`
                }}
                onTouchEnd={() => {
                  if (sheet.current) sheet.current.style.transform = ""
                  if ((drag.current?.dy || 0) > 90) setOpen(false)
                  drag.current = null
                }}
              >
                <span className="h-1.5 w-12 rounded-full bg-white/60" aria-hidden />
              </div>
              <header className="flex items-center justify-between border-b-2 border-blk-ink bg-blk-green px-5 py-4 text-white">
                <p className="kc-shout text-[36px] leading-none">{t("Your bag", "আপনার ব্যাগ")} <span className="text-blk-lime">({total})</span></p>
                <button ref={closeBtn} onClick={() => setOpen(false)} className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-white text-[18px] font-black transition-transform hover:rotate-90" aria-label={t("Close bag", "ব্যাগ বন্ধ করুন")}><Icon name="x" size={18} /></button>
              </header>

              {cart?.items?.length ? (
                <>
                  <div className="border-b-2 border-blk-ink/10 px-5 py-3">
                    <FreeDeliveryBar subtotal={subtotal} currency={currency} />
                  </div>
                  <div className="flex-1 overflow-y-auto px-5">
                    <CartLines cart={cart} compact />
                  </div>
                  <footer className="border-t-2 border-blk-ink bg-blk-paper px-5 pb-[max(env(safe-area-inset-bottom),16px)] pt-4">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[16px] font-bold">{t("Subtotal", "সাবটোটাল")}</span>
                      <span key={subtotal} className="kc-shout text-[32px] motion-safe:animate-kc-pop" data-testid="cart-subtotal">{convertToLocale({ amount: subtotal, currency_code: currency })}</span>
                    </div>
                    <p className="text-[14px] text-blk-ink/70">{t("Delivery is calculated at checkout.", "ডেলিভারি চার্জ চেকআউটে যোগ হবে।")}</p>
                    <div className="mt-3 grid grid-cols-[1fr_1.4fr] gap-2">
                      <LocalizedClientLink href="/cart" className="flex h-[52px] items-center justify-center rounded-full border-2 border-blk-ink bg-white py-3.5 text-[16px] font-bold" data-testid="go-to-cart-button">{t("View bag", "ব্যাগ দেখুন")}</LocalizedClientLink>
                      <LocalizedClientLink href="/checkout" className="flex h-[52px] items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime py-3.5 text-[16px] font-black shadow-[3px_3px_0_rgb(var(--kc-shadow))] transition-transform hover:-translate-y-0.5" data-testid="checkout-button">
                        {t("Checkout", "চেকআউট")} →
                      </LocalizedClientLink>
                    </div>
                  </footer>
                </>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center px-8 pb-10 pt-12 text-center">
                  <div className="relative">
                    <span className="flex h-28 w-28 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-lime"><BagIcon size={48} /></span>
                  </div>
                  <p className="kc-shout mt-6 text-[40px]">{t("Your bag is empty", "আপনার ব্যাগ খালি")}</p>
                  <p className="mt-1 text-[16px] text-blk-ink/70">{t("Vitamins, skincare, baby care - start with a bestseller.", "ভিটামিন, স্কিনকেয়ার, বেবি কেয়ার - বেস্টসেলার দিয়ে শুরু করুন।")}</p>
                  <LocalizedClientLink href="/store" className="mt-6 inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-ink px-6 font-bold text-white transition-transform hover:-translate-y-0.5">{t("Start shopping", "কেনাকাটা শুরু করুন")}</LocalizedClientLink>
                  <LocalizedClientLink href="/bundles" className="mt-3 text-[14px] font-bold underline underline-offset-4">{t("or see bundle offers", "অথবা কম্বো অফার দেখুন")}</LocalizedClientLink>
                </div>
              )}
            </aside>
          </div>,
          document.body
        )}
    </>
  )
}

export default CartDropdown

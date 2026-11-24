"use client"

import { useT } from "@lib/i18n/client"
import { shelfSubtotal } from "@lib/util/tax"

import { itemCount } from "@lib/util/cart-groups"
import { convertToLocale } from "@lib/util/money"
import { HttpTypes } from "@medusajs/types"
import CartLines from "@modules/kc-cart/cart-lines"
import FreeDeliveryBar from "@modules/kc-cart/free-delivery-bar"
import { BagIcon, BasketIcon, Icon } from "@modules/common/icons/kc-icons"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import ArrowCircle from "@modules/common/components/arrow-circle"
import NativeDialog from "@modules/common/components/native-dialog"
import { useParams, usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { publicPath } from "@lib/util/country-path"
import { useBagCount } from "@lib/util/bag-store"

/** The drawer is desktop-only: on phones the Bag tab goes to /cart instead. */
const isPhone = () => typeof window !== "undefined" && !window.matchMedia("(min-width: 1024px)").matches

/** Header bag button + slide-in cart drawer (a native modal `<dialog>`, see `NativeDialog`). Opens only when the Bag button is pressed, never by itself when something is added. */
const CartDropdown = ({ cart }: { cart?: HttpTypes.StoreCart | null }) => {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [bump, setBump] = useState(0)
  const pathname = usePathname()
  const router = useRouter()
  const { countryCode } = useParams() as { countryCode: string }
  const total = useBagCount(itemCount(cart))
  const onCheckout = pathname.includes("/checkout") || pathname.endsWith("/cart")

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
  // The drawer does NOT open by itself when something is added: the button pops, the count changes and the photo flies into it, and
  // the shopper opens the drawer with the Bag button. (It used to slide in after every Add, over and over when buying several things.)
  useEffect(() => setOpen(false), [pathname])
  const subtotal = shelfSubtotal(cart)
  const currency = cart?.currency_code || "bdt"

  return (
    <>
      <button
        type="button"
        onClick={() => (onCheckout || isPhone() ? router.push(publicPath(String(countryCode), "/cart")) : setOpen(true))}
        className="relative flex h-11 items-center gap-x-2.5 rounded-full bg-blk-ink pl-4 pr-3 text-[16px] font-semibold text-white transition-colors hover:bg-blk-green small:h-12"
        data-testid="nav-cart-link"
        data-cart-target
        aria-haspopup="dialog"
      >
        {/* the name is the visible text ("Bag 2") plus a hidden "items", so voice control can say what it sees */}
        <span key={`bump-${bump}`} aria-hidden className={bump ? "motion-safe:animate-kc-bump" : undefined}>
          <BasketIcon size={24} />
        </span>
        <span className="sr-only">{t("Bag", "ব্যাগ")}</span>{" "}
        <span key={`count-${total}`} className="h-[26px] min-w-[26px] rounded-full bg-blk-lime px-1.5 text-center text-[14px] font-bold leading-[26px] text-blk-ink motion-safe:animate-kc-pop">
          {total}
        </span>
        <span className="sr-only">{" "}{t(total === 1 ? "item" : "items", "টি পণ্য")}</span>
      </button>

      {open && !isPhone() && (
            <NativeDialog
              onClose={() => setOpen(false)}
              aria-label={t("Your bag", "আপনার ব্যাগ")}
              data-testid="nav-cart-dropdown"
              className="ml-auto h-dvh w-full max-w-[460px] flex-col overflow-hidden rounded-l-[32px] bg-blk-page text-blk-ink shadow-[-24px_0_60px_rgb(14_40_26/0.18)] backdrop:bg-[#0A110D]/45 backdrop:backdrop-blur-[3px] open:flex motion-safe:animate-[kc-slide-in-right_.45s_cubic-bezier(.2,.9,.25,1)]"
            >
              <header className="flex items-center justify-between gap-4 px-6 pb-4 pt-7">
                <h2 className="kc-shout flex items-center gap-3 text-[44px] leading-none">
                  {t("Your bag", "আপনার ব্যাগ")}
                  <span className="flex h-9 min-w-9 items-center justify-center rounded-full bg-blk-lime px-2.5 font-sans text-[18px] font-extrabold" aria-label={t(`${total} items`, `${total}টি পণ্য`)}>{total}</span>
                </h2>
                <button autoFocus onClick={() => setOpen(false)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white transition-colors hover:bg-blk-lime" aria-label={t("Close bag", "ব্যাগ বন্ধ করুন")}><Icon name="x" size={18} /></button>
              </header>

              {cart?.items?.length ? (
                <>
                  <div className="px-6 pb-3">
                    <FreeDeliveryBar subtotal={subtotal} currency={currency} soft />
                  </div>
                  <div className="flex-1 overflow-y-auto overflow-x-hidden px-6 pb-4 pt-1">
                    <CartLines cart={cart} compact card />
                  </div>
                  <footer className="rounded-t-[28px] bg-white px-6 pb-[max(env(safe-area-inset-bottom),24px)] pt-6 shadow-[0_-14px_32px_rgb(14_40_26/0.07)]">
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="text-[16px] font-bold">{t("Subtotal", "সাবটোটাল")}</p>
                        <p className="text-[14px] text-blk-ink/60">{t("Delivery is calculated at checkout.", "ডেলিভারি চার্জ চেকআউটে যোগ হবে।")}</p>
                      </div>
                      <span key={subtotal} className="kc-shout text-[44px] leading-none motion-safe:animate-kc-pop" data-testid="cart-subtotal">{convertToLocale({ amount: subtotal, currency_code: currency })}</span>
                    </div>
                    <div className="mt-5 grid gap-2.5">
                      <LocalizedClientLink href="/checkout" className="group/cta flex h-14 items-center justify-between rounded-full bg-blk-ink pl-7 pr-2 text-[18px] font-bold text-white transition-transform hover:-translate-y-0.5 active:translate-y-0.5" data-testid="checkout-button">
                        {t("Checkout", "চেকআউট")}
                        <ArrowCircle tone="lime" large className="transition-transform duration-300 group-hover/cta:rotate-[-35deg]" />
                      </LocalizedClientLink>
                      <LocalizedClientLink href="/cart" className="flex h-12 items-center justify-center rounded-full bg-blk-sage text-[16px] font-bold transition-colors hover:bg-blk-lime" data-testid="go-to-cart-button">{t("View bag", "ব্যাগ দেখুন")}</LocalizedClientLink>
                    </div>
                  </footer>
                </>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center px-8 pb-16 text-center">
                  <span className="flex h-28 w-28 items-center justify-center rounded-full bg-blk-lime"><BagIcon size={48} /></span>
                  <p className="kc-shout mt-7 text-[44px] leading-none">{t("Your bag is empty", "আপনার ব্যাগ খালি")}</p>
                  <p className="mt-3 max-w-[300px] text-[16px] text-blk-ink/70">{t("Vitamins, skincare, baby care - start with a bestseller.", "ভিটামিন, স্কিনকেয়ার, বেবি কেয়ার - বেস্টসেলার দিয়ে শুরু করুন।")}</p>
                  <LocalizedClientLink href="/store" className="group/cta mt-7 inline-flex h-14 items-center gap-4 rounded-full bg-blk-ink pl-7 pr-2 text-[18px] font-bold text-white transition-transform hover:-translate-y-0.5">
                    {t("Start shopping", "কেনাকাটা শুরু করুন")}
                    <ArrowCircle tone="lime" large className="transition-transform duration-300 group-hover/cta:rotate-[-35deg]" />
                  </LocalizedClientLink>
                  <LocalizedClientLink href="/bundles" className="mt-4 text-[14px] font-bold underline underline-offset-4">{t("or see bundle offers", "অথবা কম্বো অফার দেখুন")}</LocalizedClientLink>
                </div>
              )}
            </NativeDialog>
      )}
    </>
  )
}

export default CartDropdown

"use client"

import { trackQtyChange, trackViewCart } from "@lib/tracking/dom"
import { useFreeDeliveryOver } from "@modules/common/components/free-delivery"
import { deliveryIsFree, freeDeliveryBase } from "@lib/util/delivery"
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
import { useEffect, useRef, useState } from "react"
import { publicPath } from "@lib/util/country-path"
import { bagVersionNow, cartFromAdd, setKnownCart, trackBag, useBagAdding, useBagCount, useBagVersion } from "@lib/util/bag-store"
import { deleteLineItem, getDrawerCart, updateLineItem } from "@lib/data/cart"
import type { DrawerOps } from "@modules/kc-cart/line-item"

/** The drawer is desktop-only: on phones the Bag tab goes to /cart instead. */
const isPhone = () => typeof window !== "undefined" && !window.matchMedia("(min-width: 1024px)").matches

/** Header bag button + slide-in cart drawer (a native modal `<dialog>`, see `NativeDialog`). Opens only when the Bag button is pressed, never by itself when something is added. */
const CartDropdown = ({ cart }: { cart?: HttpTypes.StoreCart | null }) => {
  const t = useT()
  const freeOver = useFreeDeliveryOver()
  const [open, setOpen] = useState(false)
  const [bump, setBump] = useState(0)
  const pathname = usePathname()
  const router = useRouter()
  const { countryCode } = useParams() as { countryCode: string }
  const total = useBagCount(itemCount(cart))
  // an add is on its way (2 to 3 s on the live shop): the lines below are not final yet, so the drawer says so instead of looking finished
  const adding = useBagAdding()

  // The drawer keeps its own copy of the lines. Removing or changing a line updates it at once and the server's answer (the fresh
  // cart) settles it a moment later, without the whole page being drawn again (that took 2 to 4 seconds). A new cart from a page the
  // server drew replaces it, and when something was added elsewhere (a product card) the lines are fetched as the drawer opens.
  const [live, setLiveState] = useState<HttpTypes.StoreCart | null | undefined>(cart)
  // the same value in a ref, so a change can take a snapshot of the list as it is right now (a state value could be a render behind)
  const liveRef = useRef<HttpTypes.StoreCart | null | undefined>(cart)
  const setLive = (c: HttpTypes.StoreCart | null | undefined) => {
    liveRef.current = c
    setLiveState(c)
    setKnownCart(c) // the Bag page's loading screen draws these lines at once (lib/util/bag-store.ts)
  }
  const [liveVersion, setLiveVersion] = useState(0)
  const [problem, setProblem] = useState<string | null>(null)
  const version = useBagVersion()
  const chain = useRef<Promise<unknown>>(Promise.resolve())
  // changes made here (Remove, + and -) that the server has not answered yet. While any is pending, no server answer may replace the list: the
  // answer to the FIRST of two quick removals still has the second product in it, and used to put it back on screen until its own answer came
  // (a second or two, longer on a slow connection). Only the last answer settles the list.
  const pendingChanges = useRef(0)
  useEffect(() => {
    if (pendingChanges.current > 0) return
    setLive(cart)
    setLiveVersion(bagVersionNow())
  }, [cart])
  // Something was added elsewhere (a product card): fetch the lines a moment later, whether or not the drawer is open, so that by the time
  // the shopper presses Bag the new line is already there (it used to be fetched only on opening, so the drawer first showed the old
  // list and the new product came in about 0.7 s later). A burst of Adds waits for the last one. The phone's Bag page uses the copy too.
  useEffect(() => {
    if (version === liveVersion) return
    // the Add's own answer already carried the whole cart: show it, no second trip
    const fromAdd = cartFromAdd()
    if (fromAdd && pendingChanges.current === 0) {
      setLive(fromAdd)
      setLiveVersion(version)
      return
    }
    let current = true
    const timer = setTimeout(() => {
      getDrawerCart().then((r) => {
        if (current && !r.error && pendingChanges.current === 0) {
          setLive(r.cart ?? null)
          setLiveVersion(bagVersionNow())
        }
      })
    }, open ? 0 : 250)
    return () => {
      current = false
      clearTimeout(timer)
    }
  }, [open, version, liveVersion])
  /** change the list now, tell the server one change at a time (so a quick double tap cannot arrive out of order), keep what it answers */
  const change = (item: HttpTypes.StoreCartLineItem, next: (items: HttpTypes.StoreCartLineItem[]) => HttpTypes.StoreCartLineItem[], delta: number, send: () => Promise<{ error?: string; cart?: HttpTypes.StoreCart | null }>, failed: string) => {
    setProblem(null)
    const before = liveRef.current
    setLive(before ? { ...before, items: next(before.items || []) } : before)
    pendingChanges.current++
    const run = chain.current.then(async () => {
      try {
        const r = await trackBag(delta, async () => {
          const res = await send()
          if (res.error) throw new Error(res.error)
          return res
        }, { own: true })
        pendingChanges.current--
        // a later change is still on its way: this answer does not have it yet, so keep what is on screen and let the last answer settle it
        if (pendingChanges.current === 0) {
          setLive(r.cart ?? null)
          setLiveVersion(bagVersionNow())
        }
        return true
      } catch (e: any) {
        pendingChanges.current--
        setProblem(e?.message || failed)
        if (pendingChanges.current === 0) {
          // put the list back as it was, then (when the server can be reached) settle it from the server's own view of the bag
          setLive(before)
          getDrawerCart().then((r) => { if (!r.error && pendingChanges.current === 0) setLive(r.cart ?? null) }).catch(() => undefined)
        }
        return false
      }
    })
    chain.current = run
    return run
  }
  const tracked = (item: HttpTypes.StoreCartLineItem, delta: number) => (ok: boolean) => { if (ok) trackQtyChange(item as any, delta); return ok }
  const drawerOps: DrawerOps = {
    remove: (item) => change(item, (items) => items.filter((i) => i.id !== item.id), -Number(item.quantity), () => deleteLineItem(item.id, { fresh: true }), t("Couldn't remove", "সরানো যায়নি")).then(tracked(item, -Number(item.quantity))),
    setQty: (item, q) => change(item, (items) => items.map((i) => (i.id === item.id ? { ...i, quantity: q } : i)), q - Number(item.quantity), () => updateLineItem({ lineId: item.id, quantity: q, fresh: true }), t("Couldn't update", "বদলানো যায়নি")).then(tracked(item, q - Number(item.quantity))),
  }
  // view_cart when the drawer opens (plan 8.5)
  useEffect(() => {
    if (open) trackViewCart(liveRef.current?.items as any, freeOver)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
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
  const subtotal = shelfSubtotal(live)
  // the same rule as the checkout's free price: when the bar says "free delivery", the line under the subtotal must not say "calculated at checkout"
  const freeHere = deliveryIsFree(live, freeOver)
  const currency = live?.currency_code || cart?.currency_code || "bdt"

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

              {live?.items?.length ? (
                <>
                  <div className="px-6 pb-3">
                    <FreeDeliveryBar subtotal={freeDeliveryBase(live)} currency={currency} soft />
                  </div>
                  <div className="flex-1 overflow-y-auto overflow-x-hidden px-6 pb-4 pt-1">
                    {adding && (
                      <p role="status" className="mb-2 flex items-center gap-2 rounded-2xl bg-blk-sage px-4 py-3 text-[14px] font-semibold" data-testid="drawer-adding">
                        <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-blk-ink/25 border-t-blk-ink" aria-hidden />
                        {t("Adding to your bag…", "ব্যাগে যোগ হচ্ছে…")}
                      </p>
                    )}
                    <CartLines cart={live} compact card drawer={drawerOps} />
                    {problem && <p role="alert" className="mt-2 text-[14px] font-semibold text-red-700">{problem}</p>}
                  </div>
                  <footer className="rounded-t-[28px] bg-white px-6 pb-[max(env(safe-area-inset-bottom),24px)] pt-6 shadow-[0_-14px_32px_rgb(14_40_26/0.07)]">
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="text-[16px] font-bold">{t("Subtotal", "সাবটোটাল")}</p>
                        <p className="text-[14px] text-blk-ink/70" data-testid="drawer-delivery-note">{freeHere ? t("Delivery is free.", "ডেলিভারি ফ্রি।") : t("Delivery is calculated at checkout.", "ডেলিভারি চার্জ চেকআউটে যোগ হবে।")}</p>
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
              ) : adding ? (
                <div className="flex flex-1 flex-col items-center justify-center px-8 pb-16 text-center" role="status" data-testid="drawer-adding">
                  <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-blk-ink/20 border-t-blk-ink" aria-hidden />
                  <p className="mt-4 text-[18px] font-bold">{t("Adding to your bag…", "ব্যাগে যোগ হচ্ছে…")}</p>
                </div>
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

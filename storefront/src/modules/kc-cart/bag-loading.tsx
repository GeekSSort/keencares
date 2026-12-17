"use client"

import { freeDeliveryBase } from "@lib/util/delivery"
import { useT } from "@lib/i18n/client"
import { itemCount } from "@lib/util/cart-groups"
import { useKnownCart, usePendingAdds } from "@lib/util/bag-store"
import CartLines from "@modules/kc-cart/cart-lines"
import FreeDeliveryBar from "@modules/kc-cart/free-delivery-bar"
import PendingLines from "@modules/kc-cart/pending-lines"
import { PhoneTotals } from "@modules/kc-cart/phone-bag"
import Totals from "@modules/kc-cart/totals"
import { LargeTitle } from "@modules/mobile/list"
import SkeletonCartPage from "@modules/skeletons/templates/skeleton-cart-page"

/**
 * What the Bag page shows while the server draws the real one (`cart/loading.tsx`). The server is about 200 ms from the shopper and the page
 * data is about 100 KB, so that takes one to two seconds, and a blank skeleton (the starter's grey boxes, not the shop's look) made "open the
 * bag" feel slow right after a quick Add. The bag drawer keeps a fresh copy of the lines (`useKnownCart`), so they are drawn at once, the
 * way the page draws them, but not touchable: the real page replaces them as soon as it arrives. Products still on their way into the bag
 * (an Add tapped a moment ago) are drawn as rows marked "Adding..." on top, even in a bag that was empty. Nothing known and nothing on its
 * way keeps the skeleton.
 */
export default function BagLoading() {
  const cart = useKnownCart()
  const pending = usePendingAdds()
  const t = useT()
  const has = !!cart?.items?.length
  if (!has && !pending.length) return <SkeletonCartPage />
  const count = itemCount(cart ?? null) + pending.reduce((n, l) => n + l.quantity, 0)
  return (
    <div className="min-h-[70vh] bg-blk-paper pb-[calc(84px+env(safe-area-inset-bottom))] pt-2 small:min-h-0 small:bg-transparent small:pb-16 small:pt-0" data-testid="cart-container" aria-busy="true">
      <LargeTitle title={t("Bag", "ব্যাগ")} sub={t(`${count} ${count === 1 ? "item" : "items"}`, `${count}টি পণ্য`)} />
      <section className="hidden border-b-2 border-blk-ink bg-blk-lime small:block">
        <div className="content-container py-8 small:py-12">
          <h1 className="kc-shout text-[64px] small:text-[112px] leading-[0.85]">
            {t("Your bag", "আপনার ব্যাগ")} <span className="text-blk-leaf">({count})</span>
          </h1>
        </div>
      </section>
      <div className="content-container pt-1 small:pt-12">
        <div className="grid grid-cols-1 gap-6 small:grid-cols-[1fr_400px] small:gap-12">
          {/* `inert`: nothing in the copy can be focused or pressed until the real page is there */}
          <div className="min-w-0" inert>
            {has && <FreeDeliveryBar subtotal={freeDeliveryBase(cart)} currency={cart!.currency_code} />}
            <div className="mt-4 rounded-2xl bg-white px-4 small:rounded-[28px] small:border-2 small:border-blk-ink small:px-6">
              <PendingLines lines={pending} above={has} />
              {has && <CartLines cart={cart!} />}
            </div>
          </div>
          {has && (
            <div className="grid gap-6 small:hidden" inert>
              <PhoneTotals cart={cart!} />
            </div>
          )}
          {has && (
          <aside className="hidden self-start small:block" inert>
            <div className="rounded-[28px] border-2 border-blk-ink bg-white p-6 shadow-[6px_6px_0_rgb(var(--kc-shadow))]">
              <p className="kc-shout text-[36px]">{t("Summary", "হিসাব")}</p>
              <div className="mt-3"><Totals cart={cart!} /></div>
            </div>
          </aside>
          )}
        </div>
      </div>
    </div>
  )
}

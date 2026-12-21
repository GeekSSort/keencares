import { freeDeliveryBase } from "@lib/util/delivery"
import { getT } from "@lib/i18n/server"
import { itemCount } from "@lib/util/cart-groups"
import { HttpTypes } from "@medusajs/types"
import Breadcrumbs from "@modules/common/components/breadcrumbs"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import CartLines from "@modules/kc-cart/cart-lines"
import FreeDeliveryBar from "@modules/kc-cart/free-delivery-bar"
import PromoCode from "@modules/kc-cart/promo-code"
import Totals from "@modules/kc-cart/totals"
import { LargeTitle } from "@modules/mobile/list"
import { PhoneCheckoutBar, PhonePromoRow, PhoneTotals } from "@modules/kc-cart/phone-bag"
import BagCatchUp from "@modules/kc-cart/bag-catch-up"
import EmptyCartMessage from "../components/empty-cart-message"
import TrackEvent from "@modules/common/components/track-event"
import { viewCartPayload } from "@lib/tracking/item"
import { getFreeDeliveryOver } from "@lib/data/kc"

const CartTemplate = async ({ cart, online = "" }: { cart: HttpTypes.StoreCart | null; /** online payment methods switched on, e.g. "bKash & card" */ online?: string }) => {
  const count = itemCount(cart)
  const [t, freeOver] = await Promise.all([getT(), getFreeDeliveryOver()])
  // what this page shows, for BagCatchUp to tell whether an add that was on its way when Bag was tapped is in it
  const lines = (cart?.items || []).map((i) => `${i.id}:${i.quantity}`).join(",")
  const onlineLabel = t(online, online.replaceAll("bKash", "বিকাশ").replaceAll("&", "ও").replaceAll("card", "কার্ড"))
  return (
    <div className="min-h-[70vh] bg-blk-paper pb-[calc(84px+env(safe-area-inset-bottom))] pt-2 small:min-h-0 small:bg-transparent small:pb-16 small:pt-0" data-testid="cart-container">
      {count > 0 && <TrackEvent name="view_cart" payload={viewCartPayload(cart?.items as any, freeOver)} />}
      {/* phones: iOS large title instead of the yellow banner + breadcrumbs */}
      <LargeTitle title={t("Bag", "ব্যাগ")} sub={count > 0 ? t(`${count} ${count === 1 ? "item" : "items"}`, `${count}টি পণ্য`) : undefined} />
      <section className="hidden border-b-2 border-blk-ink bg-blk-lime small:block">
        <div className="content-container py-8 small:py-12">
          <Breadcrumbs countryCode={cart?.region?.countries?.[0]?.iso_2 || "bd"} items={[{ label: t("Bag", "ব্যাগ"), href: "/cart" }]} className="mb-4" />
          <h1 className="kc-shout text-[64px] small:text-[112px] leading-[0.85]">
            {t("Your bag", "আপনার ব্যাগ")} {count > 0 && <span className="text-blk-leaf">({count})</span>}
          </h1>
        </div>
      </section>

      <div className="content-container pt-1 small:pt-12">
        {cart?.items?.length ? (
          <div className="grid grid-cols-1 gap-6 small:grid-cols-[1fr_400px] small:gap-12">
            <div className="min-w-0">
              <FreeDeliveryBar subtotal={freeDeliveryBase(cart)} currency={cart.currency_code} />
              <div className="mt-4 rounded-2xl bg-white px-4 small:rounded-[28px] small:border-2 small:border-blk-ink small:px-6">
                <BagCatchUp lines={lines} above />
                <CartLines cart={cart} />
              </div>
              <LocalizedClientLink href="/store" className="mt-5 hidden items-center gap-2 text-[16px] font-bold small:inline-flex underline underline-offset-4 hover:text-blk-leaf">
                ← {t("Continue shopping", "আরও কেনাকাটা করুন")}
              </LocalizedClientLink>
            </div>

            <div className="grid gap-6 small:hidden">
              <PhonePromoRow cart={cart} />
              <PhoneTotals cart={cart} />
              <p className="flex items-center justify-center gap-1.5 text-center text-[14px] text-blk-ink/70"><Icon name="shield" size={15} className="shrink-0" />{t("100% original - Cash on delivery", "100% অরিজিনাল - ক্যাশ অন ডেলিভারি")}{onlineLabel && ` - ${onlineLabel}`}</p>
              <PhoneCheckoutBar cart={cart} />
            </div>

            <aside className="hidden self-start small:sticky small:top-[160px] small:block">
              <div className="rounded-[28px] border-2 border-blk-ink bg-white p-6 shadow-[6px_6px_0_rgb(var(--kc-shadow))]">
                <p className="kc-shout text-[36px]">{t("Summary", "হিসাব")}</p>
                <div className="mt-3"><Totals cart={cart} /></div>
                <div className="mt-5"><PromoCode cart={cart} /></div>
                <LocalizedClientLink href="/checkout" className="mt-6 flex h-14 items-center justify-center rounded-full border-2 border-blk-ink bg-blk-green text-[18px] font-black text-white shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-all hover:-translate-y-0.5 hover:bg-blk-ink" data-testid="checkout-button">
                  {t("Checkout", "চেকআউট")} →
                </LocalizedClientLink>
                <ul className="mt-5 grid grid-cols-3 gap-2 text-center text-[12px] font-bold leading-tight">
                  <li className="flex items-center justify-center gap-1.5 rounded-2xl bg-blk-lime px-2 py-2.5"><Icon name="check" size={16} className="shrink-0" />{t("100% original", "100% অরিজিনাল")}</li>
                  <li className="flex items-center justify-center gap-1.5 rounded-2xl bg-blk-paper px-2 py-2.5"><Icon name="cash" size={16} className="shrink-0" />{t("Cash on delivery", "ক্যাশ অন ডেলিভারি")}</li>
                  <li className="flex items-center justify-center gap-1.5 rounded-2xl bg-blk-paper px-2 py-2.5"><Icon name={online ? "mobile" : "box"} size={16} className="shrink-0" />{onlineLabel || t("Check before you pay", "দেখে টাকা দিন")}</li>
                </ul>
              </div>
            </aside>
          </div>
        ) : (
          <BagCatchUp lines={lines} fallback={<EmptyCartMessage />} />
        )}
      </div>
    </div>
  )
}

export default CartTemplate

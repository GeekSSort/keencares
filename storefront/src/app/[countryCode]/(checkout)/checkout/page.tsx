import { getT } from "@lib/i18n/server"
import { retrieveCart } from "@lib/data/cart"
import { getCartId } from "@lib/data/cookies"
import { getRegion } from "@lib/data/regions"
import { retrieveCustomer } from "@lib/data/customer"
import { listCartShippingMethods } from "@lib/data/fulfillment"
import { listCartPaymentMethods } from "@lib/data/payment"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Track } from "@modules/layout/components/analytics"
import CheckoutForm from "@modules/kc-checkout/checkout-form"
import OrderSummary from "@modules/kc-checkout/order-summary"
import { Metadata } from "next"
import { Suspense } from "react"

export const generateMetadata = async (): Promise<Metadata> => ({ title: (await getT())("Checkout", "চেকআউট"), robots: { index: false } })

export default async function Checkout({ params }: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await params
  // Everything the page needs is asked for at once. It used to read the cart, THEN the delivery options, the payment methods and the
  // customer: two trips to the server one after the other (about 2 s on the live shop before the form could be drawn). The cart's id is in
  // the cookie and the region comes from the country in the address (the shop has one), so none of them has to wait for the cart.
  const cartId = await getCartId()
  const [cart, shippingOptions, providers, customer, t] = await Promise.all([
    retrieveCart(),
    cartId ? listCartShippingMethods(cartId) : null,
    getRegion(countryCode).then((r) => (r ? listCartPaymentMethods(r.id) : null)),
    retrieveCustomer(),
    getT(),
  ])

  if (!cart || !cart.items?.length) {
    return (
      <div className="content-container py-20 text-center small:py-24">
        <p className="text-[24px] font-bold small:hidden">{t("Your bag is empty", "আপনার ব্যাগ খালি")}</p>
        <p className="kc-shout hidden text-[56px] small:block">{t("Your bag is empty", "আপনার ব্যাগ খালি")}</p>
        <p className="mt-2 text-blk-ink/70">{t("Add something you love, then come back to check out.", "পছন্দের পণ্য ব্যাগে নিন, তারপর চেকআউট করুন।")}</p>
        <LocalizedClientLink href="/store" className="mt-8 inline-flex h-[50px] items-center rounded-[14px] bg-blk-green px-8 text-[16px] font-semibold text-white small:h-12 small:rounded-full small:border-2 small:border-blk-ink small:bg-blk-ink small:px-6 small:text-[16px] small:font-bold">{t("Start shopping", "কেনাকাটা শুরু করুন")}</LocalizedClientLink>
      </div>
    )
  }

  return (
    <div className="content-container grid grid-cols-1 gap-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-4 small:grid-cols-[1fr_420px] small:gap-12 small:pb-10 small:pt-10">
      <Track name="InitiateCheckout" once={`kc-checkout-${cart.id}`} />
      <div className="min-w-0 small:order-2">
        <OrderSummary cart={cart} />
      </div>
      <div className="min-w-0 small:order-1">
        <h1 className="kc-shout sr-only text-[72px] leading-none small:not-sr-only small:mb-5">{t("Checkout", "চেকআউট")}</h1>
        <Suspense>
          <CheckoutForm cart={cart} customer={customer} shippingOptions={shippingOptions || []} providers={providers || []} />
        </Suspense>
      </div>
    </div>
  )
}

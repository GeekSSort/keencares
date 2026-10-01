import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { listCartShippingMethods } from "@lib/data/fulfillment"
import { listCartPaymentMethods } from "@lib/data/payment"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import CheckoutForm from "@modules/kc-checkout/checkout-form"
import OrderSummary from "@modules/kc-checkout/order-summary"
import { Metadata } from "next"
import { Suspense } from "react"

export const metadata: Metadata = { title: "Checkout", robots: { index: false } }

export default async function Checkout() {
  const cart = await retrieveCart()

  if (!cart || !cart.items?.length) {
    return (
      <div className="content-container py-20 text-center small:py-24">
        <p className="text-[22px] font-bold small:hidden">Your bag is empty</p>
        <p className="kc-shout hidden text-[56px] small:block">Your bag is empty</p>
        <p className="mt-2 text-blk-ink/70">Add something you love, then come back to check out.</p>
        <LocalizedClientLink href="/store" className="mt-8 inline-flex h-[50px] items-center rounded-[14px] bg-blk-green px-8 text-[17px] font-semibold text-white small:h-12 small:rounded-full small:border-2 small:border-blk-ink small:bg-blk-ink small:px-6 small:text-[16px] small:font-bold">Start shopping</LocalizedClientLink>
      </div>
    )
  }

  const [customer, shippingOptions, providers] = await Promise.all([
    retrieveCustomer(),
    listCartShippingMethods(cart.id),
    listCartPaymentMethods(cart.region?.id ?? ""),
  ])

  return (
    <div className="content-container grid grid-cols-1 gap-4 pb-[calc(96px+env(safe-area-inset-bottom))] pt-4 small:grid-cols-[1fr_420px] small:gap-12 small:pb-10 small:pt-10">
      <div className="min-w-0 small:order-2">
        <OrderSummary cart={cart} />
      </div>
      <div className="min-w-0 small:order-1">
        <h1 className="kc-shout sr-only text-[72px] leading-none small:not-sr-only small:mb-5">Checkout</h1>
        <Suspense>
          <CheckoutForm cart={cart} customer={customer} shippingOptions={shippingOptions || []} providers={providers || []} />
        </Suspense>
      </div>
    </div>
  )
}

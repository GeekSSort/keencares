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
      <div className="content-container py-24 text-center">
        <p className="kc-shout text-[56px]">Your bag is empty</p>
        <p className="mt-2 text-blk-ink/70">Add something you love, then come back to check out.</p>
        <LocalizedClientLink href="/store" className="mt-8 inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-ink px-6 font-bold text-white">Start shopping</LocalizedClientLink>
      </div>
    )
  }

  const [customer, shippingOptions, providers] = await Promise.all([
    retrieveCustomer(),
    listCartShippingMethods(cart.id),
    listCartPaymentMethods(cart.region?.id ?? ""),
  ])

  return (
    <div className="content-container grid grid-cols-1 gap-6 pb-10 pt-6 small:grid-cols-[1fr_420px] small:gap-12 small:pt-10">
      <div className="small:order-2">
        <OrderSummary cart={cart} />
      </div>
      <div className="small:order-1">
        <h1 className="kc-shout mb-5 text-[52px] small:text-[72px] leading-none">Checkout</h1>
        <Suspense>
          <CheckoutForm cart={cart} customer={customer} shippingOptions={shippingOptions || []} providers={providers || []} />
        </Suspense>
      </div>
    </div>
  )
}

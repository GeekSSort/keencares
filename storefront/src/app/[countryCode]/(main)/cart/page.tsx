import { listCartPaymentMethods } from "@lib/data/payment"
import { onlinePaymentsLabel } from "@lib/util/payment-label"
import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import CartTemplate from "@modules/cart/templates"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = {
  title: "Cart",
  description: "View your cart",
  robots: { index: false, follow: false },
}

export default async function Cart() {
  const cart = await retrieveCart().catch((error) => {
    console.error(error)
    return notFound()
  })

  const customer = await retrieveCustomer()

  const online = cart?.region_id ? onlinePaymentsLabel(await listCartPaymentMethods(cart.region_id)) : ""

  return <CartTemplate cart={cart} customer={customer} online={online} />
}

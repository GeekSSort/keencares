import { getT } from "@lib/i18n/server"
import { listCartPaymentMethods } from "@lib/data/payment"
import { onlinePaymentsLabel } from "@lib/util/payment-label"
import { retrieveCart } from "@lib/data/cart"
import CartTemplate from "@modules/cart/templates"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("Cart", "ব্যাগ"), description: t("View your cart", "আপনার ব্যাগ দেখুন"), robots: { index: false, follow: false } }
}

export default async function Cart() {
  const cart = await retrieveCart().catch((error) => {
    console.error(error)
    return notFound()
  })

  // (it read the signed-in customer here too, a trip to the server the page never used)
  const online = cart?.region_id ? onlinePaymentsLabel(await listCartPaymentMethods(cart.region_id)) : ""

  return <CartTemplate cart={cart} online={online} />
}

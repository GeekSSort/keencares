import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { backendUrl } from "../../../../lib/urls"
import { normalizeBdPhone } from "../../../../lib/phone"
import { cartForPayment, requireCartId, placeOrder, sslClient, SSL_PROVIDER, successRedirect, withCartLock } from "../../../../lib/checkout"

// POST /store/payments/sslcommerz { cart_id } -> { url } (the SSLCommerz payment page, or the order when already paid)
export async function POST(req: MedusaRequest<{ cart_id: string }>, res: MedusaResponse) {
  const { cart, session } = await cartForPayment(req.scope, requireCartId(req.body?.cart_id), SSL_PROVIDER)
  // already paid on an earlier page (back button, "Pay" pressed again): finish the order with that payment
  // instead of opening a second page that would take the money twice
  if ((await sslClient(req.scope).paidAttempts(String(session.data?.tran_id || ""))).length) {
    return res.json({ url: successRedirect(await withCartLock(cart.id, () => placeOrder(req.scope, cart.id))) })
  }
  const a = cart.shipping_address || {}
  const name = [a.first_name, a.last_name].filter(Boolean).join(" ") || "Customer"
  const phone = normalizeBdPhone(a.phone) || a.phone || "01700000000"
  const items = cart.items || []
  const back = `${backendUrl()}/payments/sslcommerz/return?cart_id=${cart.id}`

  const { url } = await sslClient(req.scope).createGatewaySession({
    tran_id: String(session.data?.tran_id),
    total_amount: Number(cart.total).toFixed(2),
    currency: "BDT",
    success_url: `${back}&result=success`,
    fail_url: `${back}&result=fail`,
    cancel_url: `${back}&result=cancel`,
    ipn_url: `${backendUrl()}/hooks/payment/sslcommerz_sslcommerz`,
    value_a: session.id,
    value_b: cart.id,
    cus_name: name,
    cus_email: cart.email || "customer@keencares.com",
    cus_phone: phone,
    cus_add1: a.address_1 || "N/A",
    cus_city: a.city || "Dhaka",
    cus_postcode: a.postal_code || "1000",
    cus_country: "Bangladesh",
    shipping_method: "Courier",
    ship_name: name,
    ship_add1: a.address_1 || "N/A",
    ship_city: a.city || "Dhaka",
    ship_postcode: a.postal_code || "1000",
    ship_country: "Bangladesh",
    num_of_item: items.reduce((n: number, i: any) => n + Number(i.quantity), 0),
    product_name: items.map((i: any) => i.title).join(", ").slice(0, 250) || "KeenCares order",
    product_category: "Health & Beauty",
    product_profile: "physical-goods",
  })
  res.json({ url })
}

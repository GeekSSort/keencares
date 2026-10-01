import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { backendUrl, normalizeBdPhone } from "../../../../lib/bd"
import { BKASH_PROVIDER, bkashClient, cartForPayment } from "../../../../lib/checkout"

// POST /store/payments/bkash { cart_id } -> { url } (the bKash approval page)
export async function POST(req: MedusaRequest<{ cart_id: string }>, res: MedusaResponse) {
  const { cart, session } = await cartForPayment(req.scope, req.body.cart_id, BKASH_PROVIDER)
  const { url, paymentID } = await bkashClient(req.scope).createGatewaySession({
    amount: Number(cart.total),
    payerReference: normalizeBdPhone(cart.shipping_address?.phone) || "customer",
    invoice: cart.id,
    callbackURL: `${backendUrl()}/payments/bkash/return?cart_id=${cart.id}&session_id=${session.id}`,
  })
  // Remember the bKash payment on the session so it can be verified later
  await req.scope.resolve(Modules.PAYMENT).updatePaymentSession({
    id: session.id,
    amount: session.amount,
    currency_code: session.currency_code,
    data: { ...(session.data || {}), paymentID },
  })
  res.json({ url })
}

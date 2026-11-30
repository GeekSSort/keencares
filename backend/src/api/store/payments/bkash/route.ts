import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { backendUrl } from "../../../../lib/urls"
import { normalizeBdPhone } from "../../../../lib/phone"
import { BKASH_PROVIDER, bkashClient, cartForPayment, requireCartId, placeOrder, successRedirect, withCartLock } from "../../../../lib/checkout"

// POST /store/payments/bkash { cart_id } -> { url } (the bKash approval page, or the order when it is already paid)
export async function POST(req: MedusaRequest<{ cart_id: string }>, res: MedusaResponse) {
  const cartId = requireCartId(req.body?.cart_id)
  const url = await withCartLock(cartId, async () => {
    const { cart, session } = await cartForPayment(req.scope, cartId, BKASH_PROVIDER)
    const payment = req.scope.resolve(Modules.PAYMENT)
    // an earlier bKash payment for this bag that went through (the customer came back before the order was
    // placed): finish the order with it instead of asking for the money a second time
    if (session.data?.paymentID) {
      const was = await bkashClient(req.scope).queryPayment(String(session.data.paymentID))
      if (was.transactionStatus === "Completed") {
        await payment.updatePaymentSession({
          id: session.id, amount: session.amount, currency_code: session.currency_code,
          data: { ...(session.data || {}), trxID: was.trxID, transactionStatus: "Completed" },
        })
        return successRedirect(await placeOrder(req.scope, cart.id))
      }
    }
    const { url: page, paymentID } = await bkashClient(req.scope).createGatewaySession({
      amount: Number(cart.total),
      payerReference: normalizeBdPhone(cart.shipping_address?.phone) || "customer",
      invoice: cart.id,
      callbackURL: `${backendUrl()}/payments/bkash/return?cart_id=${cart.id}&session_id=${session.id}`,
    })
    // remember the newest bKash payment: only this one may be executed on return (see the return route)
    await payment.updatePaymentSession({
      id: session.id,
      amount: session.amount,
      currency_code: session.currency_code,
      // and what was asked for: the return route refuses to charge if the bag has changed since, and checks the gateway charged exactly this
      data: { ...(session.data || {}), paymentID, amount_asked: Number(cart.total) },
    })
    return page
  })
  res.json({ url })
}

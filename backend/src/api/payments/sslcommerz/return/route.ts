import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { cartForPayment, failRedirect, orderForCart, placeOrder, requireCartId, SSL_PROVIDER, sslClient, successRedirect, withCartLock } from "../../../../lib/checkout"
import { flagPaidUnplaced } from "../../../../lib/paid-unplaced"

/** Asks the gateway itself whether this bag's payment went through: a return URL alone proves nothing (anyone can open it). */
async function paidAtGateway(scope: MedusaRequest["scope"], cartId: string): Promise<{ ref: string; amount: number } | null> {
  try {
    const { session } = await cartForPayment(scope, cartId, SSL_PROVIDER)
    const tran = String(session.data?.tran_id || "")
    if (!tran) return null
    const paid = await sslClient(scope).paidAttempts(tran)
    return paid.length ? { ref: String(paid[0].bank_tran_id || paid[0].val_id || tran), amount: Number(paid[0].amount) || 0 } : null
  } catch {
    return null
  }
}

// SSLCommerz sends the customer back here (as a form POST). We never trust the
// posted status: placing the order re-checks the payment with SSLCommerz.
async function handle(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  if (q.result !== "success") {
    return res.redirect(303, failRedirect(q.result === "cancel" ? "Payment was cancelled. Choose a payment method to try again." : "Payment failed. Please try again or choose cash on delivery."))
  }
  let cartId = ""
  try {
    cartId = requireCartId(q.cart_id)
    // two returns for the same bag (a reload, a double submit) run one after the other; the IPN's completion is
    // covered by Medusa's own lock on the cart
    const orderId = await withCartLock(cartId, async () => {
      // the IPN may have placed it already
      const placed = await orderForCart(req.scope, cartId)
      if (placed) return placed
      // this address finishes only a bag that is paying with SSLCommerz
      await cartForPayment(req.scope, cartId, SSL_PROVIDER)
      return placeOrder(req.scope, cartId)
    })
    res.redirect(303, successRedirect(orderId))
  } catch (e: any) {
    req.scope.resolve("logger").warn(`[sslcommerz] return for ${cartId}: ${e.message}`)
    // the gateway confirms the money was taken but the order was not placed: tell the owner and let the job try again. (The IPN may place it
    // first; the job skips a cart that has become an order.) A return nobody paid for is not reported.
    const paid = await paidAtGateway(req.scope, cartId)
    if (paid) await flagPaidUnplaced(req.scope, cartId, { gateway: "SSLCommerz", ref: paid.ref, amount: paid.amount, error: e.message })
    res.redirect(303, failRedirect("We could not confirm your payment yet. If money was taken, contact us with your phone number."))
  }
}
export const POST = handle
export const GET = handle

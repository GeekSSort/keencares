import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { failRedirect, placeOrder, successRedirect, withCartLock } from "../../../../lib/checkout"

// SSLCommerz sends the customer back here (as a form POST). We never trust the
// posted status: placing the order re-checks the payment with SSLCommerz.
async function handle(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  const cartId = q.cart_id
  if (q.result !== "success") {
    return res.redirect(303, failRedirect(q.result === "cancel" ? "Payment was cancelled. Choose a payment method to try again." : "Payment failed. Please try again or choose cash on delivery."))
  }
  try {
    // two returns for the same bag (a reload, a double submit) run one after the other; the IPN's completion is
    // covered by Medusa's own lock on the cart
    const orderId = await withCartLock(cartId, () => placeOrder(req.scope, cartId))
    res.redirect(303, successRedirect(orderId))
  } catch (e: any) {
    req.scope.resolve("logger").warn(`[sslcommerz] return for ${cartId}: ${e.message}`)
    res.redirect(303, failRedirect("We could not confirm your payment yet. If money was taken, contact us with your phone number."))
  }
}
export const POST = handle
export const GET = handle

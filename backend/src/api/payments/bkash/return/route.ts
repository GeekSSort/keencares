import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { BKASH_PROVIDER, bkashClient, cartForPayment, failRedirect, orderForCart, placeOrder, successRedirect, withCartLock } from "../../../../lib/checkout"

// bKash sends the customer back here with ?paymentID=&status=success|failure|cancel
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  if (q.status !== "success") {
    return res.redirect(303, failRedirect(q.status === "cancel" ? "bKash payment was cancelled." : "bKash payment failed. Please try again."))
  }
  try {
    // bKash takes the money only when we execute, so every check that stops a second charge comes before it
    const to = await withCartLock(q.cart_id, async () => {
      // the bag already became an order (another tab, a reload, a second click): do not take the money again
      const placed = await orderForCart(req.scope, q.cart_id)
      if (placed) return successRedirect(placed)
      // the session is the cart's own, not one named in the URL; only its latest bKash payment may be executed,
      // so a payment page left open in another tab can no longer charge once a newer one was started
      const { session } = await cartForPayment(req.scope, q.cart_id, BKASH_PROVIDER)
      if (!q.paymentID || session.data?.paymentID !== q.paymentID) {
        return failRedirect("This bKash payment was replaced by a newer one, so nothing was charged. Please pay again from this page.")
      }
      const exec = await bkashClient(req.scope).execute(q.paymentID)
      if (exec.transactionStatus !== "Completed") throw new Error(exec.statusMessage || "not completed")

      await req.scope.resolve(Modules.PAYMENT).updatePaymentSession({
        id: session.id,
        amount: session.amount,
        currency_code: session.currency_code,
        data: { ...(session.data || {}), paymentID: q.paymentID, trxID: exec.trxID, transactionStatus: "Completed" },
      })
      return successRedirect(await placeOrder(req.scope, q.cart_id))
    })
    res.redirect(303, to)
  } catch (e: any) {
    req.scope.resolve("logger").warn(`[bkash] return for ${q.cart_id}: ${e.message}`)
    res.redirect(303, failRedirect("We could not confirm your bKash payment. If money was taken, contact us with your phone number."))
  }
}

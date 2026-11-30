import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { BKASH_PROVIDER, bkashClient, cartForPayment, failRedirect, orderForCart, placeOrder, requireCartId, successRedirect, withCartLock } from "../../../../lib/checkout"
import { flagPaidUnplaced } from "../../../../lib/paid-unplaced"
import { sameAmount } from "../../../../lib/payment-amount"
import { TG, tellOwner } from "../../../../lib/telegram"

// bKash sends the customer back here with ?paymentID=&status=success|failure|cancel
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  if (q.status !== "success") {
    return res.redirect(303, failRedirect(q.status === "cancel" ? "bKash payment was cancelled." : "bKash payment failed. Please try again."))
  }
  // what bKash has charged once we executed, so a later failure can be reported with the figure
  let charged: { ref: string; amount: number } | null = null
  try {
    requireCartId(q.cart_id)
    // bKash takes the money only when we execute, so every check that stops a second charge comes before it
    const to = await withCartLock(q.cart_id, async () => {
      // the bag already became an order (another tab, a reload, a second click): do not take the money again
      const placed = await orderForCart(req.scope, q.cart_id)
      if (placed) return successRedirect(placed)
      // the session is the cart's own, not one named in the URL; only its latest bKash payment may be executed,
      // so a payment page left open in another tab can no longer charge once a newer one was started
      const { cart, session } = await cartForPayment(req.scope, q.cart_id, BKASH_PROVIDER)
      if (!q.paymentID || session.data?.paymentID !== q.paymentID) {
        return failRedirect("This bKash payment was replaced by a newer one, so nothing was charged. Please pay again from this page.")
      }
      // the amount bKash was asked for must still be the bag's total: a bag changed in another tab after this page was opened would be
      // charged the old amount and then complete at the new one
      const asked = Number(session.data?.amount_asked)
      if (Number.isFinite(asked) && !sameAmount(asked, Number(cart.total))) {
        return failRedirect("Your bag changed after this bKash payment was started, so nothing was charged. Please pay again.")
      }
      const exec = await bkashClient(req.scope).execute(q.paymentID)
      if (exec.transactionStatus !== "Completed") throw new Error(exec.statusMessage || "not completed")
      const got = Number(exec.amount)
      charged = { ref: String(exec.trxID || q.paymentID), amount: Number.isFinite(got) && got > 0 ? got : Number(cart.total) }
      if (Number.isFinite(asked) && Number.isFinite(got) && !sameAmount(asked, got)) {
        await tellOwner(TG.paymentMismatch({ gateway: "bKash", cart: q.cart_id, asked, charged: got, ref: charged.ref }))
      }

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
    // money was taken and the order was not placed: mark the bag, tell the owner, and let the job try again (lib/paid-unplaced.ts)
    if (charged) await flagPaidUnplaced(req.scope, q.cart_id, { gateway: "bKash", ref: (charged as any).ref, amount: (charged as any).amount, error: e.message })
    res.redirect(303, failRedirect(charged
      ? "Your bKash payment went through but we could not place the order yet. We have been told and will finish it; you do not need to pay again. Contact us with your phone number if you do not hear from us."
      : "We could not confirm your bKash payment. If money was taken, contact us with your phone number."))
  }
}

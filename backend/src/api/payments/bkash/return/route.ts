import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import { bkashClient, failRedirect, placeOrder, successRedirect } from "../../../../lib/checkout"

// bKash sends the customer back here with ?paymentID=&status=success|failure|cancel
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = req.query as Record<string, string>
  if (q.status !== "success") {
    return res.redirect(303, failRedirect(q.status === "cancel" ? "bKash payment was cancelled." : "bKash payment failed. Please try again."))
  }
  try {
    const exec = await bkashClient(req.scope).execute(q.paymentID)
    if (exec.transactionStatus !== "Completed") throw new Error(exec.statusMessage || "not completed")

    const payment = req.scope.resolve(Modules.PAYMENT)
    const session = await payment.retrievePaymentSession(q.session_id)
    await payment.updatePaymentSession({
      id: session.id,
      amount: session.amount,
      currency_code: session.currency_code,
      data: { ...(session.data || {}), paymentID: q.paymentID, trxID: exec.trxID, transactionStatus: "Completed" },
    })
    const orderId = await placeOrder(req.scope, q.cart_id)
    res.redirect(303, successRedirect(orderId))
  } catch (e: any) {
    req.scope.resolve("logger").warn(`[bkash] return for ${q.cart_id}: ${e.message}`)
    res.redirect(303, failRedirect("We could not confirm your bKash payment. If money was taken, contact us with your phone number."))
  }
}

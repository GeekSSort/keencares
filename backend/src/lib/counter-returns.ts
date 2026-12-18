import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError, Modules } from "@medusajs/framework/utils"
import { beginReceiveReturnWorkflow, beginReturnOrderWorkflow, confirmReturnReceiveWorkflow, confirmReturnRequestWorkflow, receiveItemReturnRequestWorkflow, refundPaymentWorkflow, requestItemReturnWorkflow } from "@medusajs/medusa/core-flows"
import { dhakaMidnight } from "./dates"
import { lineRefund, refundTotal } from "./finance"
import { getOrder, setOrderMeta } from "./orders"
import { readOrders } from "./order-feed"
import { reversePointsForReturn } from "./loyalty"
import { withKeyLock } from "./key-lock"
import { writeOff } from "./writeoffs"
import { SalePayment, dueLeftOn, isCounterOrder, receiptNumber } from "./counter-rules"

const RETURN_FIELDS = [
  "id", "display_id", "created_at", "status", "total", "metadata", "shipping_address.first_name", "shipping_address.last_name", "shipping_address.phone",
  "items.id", "items.variant_id", "items.title", "items.product_title", "items.variant_title", "items.thumbnail", "items.quantity", "items.total",
  "items.detail.delivered_quantity", "items.detail.return_requested_quantity", "items.detail.return_received_quantity",
  "payment_collections.payments.id", "payment_collections.payments.amount", "payment_collections.payments.captured_at",
  "payment_collections.payments.refunds.amount",
]

/** A receipt printed while the till was offline ("OFF-261005-1406-3") -> the order it became when it was sent to the server. */
async function offlineReceipt(container: MedusaContainer, code: string) {
  const receipt = code.trim().toUpperCase()
  if (!/^OFF-[0-9-]+$/.test(receipt)) return null
  // ponytail: scans four months of orders for the offline receipt number; give it its own column when that gets slow
  const data = await readOrders(container, { fields: ["id", "display_id", "metadata"], filters: { created_at: { $gte: dhakaMidnight(120) } } })
  const found = data.find((o) => o.metadata?.kc_offline?.receipt === receipt)
  if (!found) throw new MedusaError(MedusaError.Types.NOT_FOUND, `No sale has the offline receipt ${receipt}. If it was made today, it may not have been sent to the server yet.`)
  return found.display_id as number
}

/** The order a scanned receipt belongs to, with what can still be brought back and what each piece refunds. */
export async function findReturnOrder(container: MedusaContainer, code: string) {
  const display_id = (await offlineReceipt(container, code)) ?? receiptNumber(code)
  if (!display_id) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That is not a receipt number. Scan the barcode on the receipt, or type the number (KC-209).")
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: RETURN_FIELDS, filters: { display_id } as any })
  const o = data[0] as any
  if (!o) throw new MedusaError(MedusaError.Types.NOT_FOUND, `No order has the number KC-${display_id}`)
  const pays = ((o.payment_collections || []) as any[]).flatMap((pc) => pc.payments || []).filter((p) => p.captured_at)
  const paid = pays.reduce((s, p) => s + Number(p.amount), 0)
  const refunded = pays.reduce((s, p) => s + ((p.refunds || []) as any[]).reduce((r, x) => r + Number(x.amount), 0), 0)
  return {
    id: o.id as string,
    display_id: o.display_id as number,
    created_at: o.created_at,
    canceled: o.status === "canceled",
    counter: isCounterOrder(o),
    payment: (o.metadata?.kc_counter_payment || null) as SalePayment | null,
    // what the customer still owes on this sale; a return can be taken off it instead of handing money back
    due_left: dueLeftOn(o),
    name: [o.shipping_address?.first_name, o.shipping_address?.last_name].filter(Boolean).join(" "),
    phone: o.shipping_address?.phone || null,
    total: Number(o.total),
    paid,
    refunded,
    items: ((o.items || []) as any[]).map((i) => {
      const d = i.detail || {}
      const back = Number(d.return_requested_quantity || 0) + Number(d.return_received_quantity || 0)
      return {
        id: i.id as string,
        variant_id: (i.variant_id || null) as string | null,
        title: (i.product_title || i.title) as string,
        variant_title: i.variant_title && i.variant_title !== "Default Title" && i.variant_title !== (i.product_title || i.title) ? (i.variant_title as string) : null,
        thumbnail: (i.thumbnail || null) as string | null,
        quantity: Number(i.quantity),
        returned: back,
        // only what the customer actually received can come back
        returnable: Math.max(0, Number(d.delivered_quantity || 0) - back),
        // what the customer paid for the pieces not yet returned (discounts included), and how many those are;
        // the refund for q pieces is lineRefund(line_total, remaining, q) in lib/finance.ts
        line_total: Number(i.total),
        remaining: Math.max(0, Number(i.quantity) - back),
        unit_refund: lineRefund(Number(i.total), Math.max(0, Number(i.quantity) - back), 1),
      }
    }),
  }
}

export type CounterReturnInput = { order_id: string; items: { id: string; quantity: number; damaged?: boolean }[]; refund_by: SalePayment; note?: string | null }

/**
 * Takes items back over the counter: the return is recorded on the order, the items go back on the shelf
 * (for products whose stock is counted) and the money is recorded as refunded. One step for the cashier.
 */
export function returnAtCounter(container: MedusaContainer, input: CounterReturnInput, staffId?: string) {
  // one return per order at a time: two quick returns each read what was already refunded, each passed the "not more than was paid" check, and each
  // appended to `kc_returns` from a copy read earlier, so one of them could be lost from the books
  return withKeyLock(`return:${input.order_id}`, () => returnNow(container, input, staffId))
}

async function returnNow(container: MedusaContainer, input: CounterReturnInput, staffId?: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "order", fields: ["id", "display_id"], filters: { id: input.order_id } })
  if (!data[0]) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found")
  const order = await findReturnOrder(container, String((data[0] as any).display_id))
  if (order.canceled) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This order was cancelled, so nothing can be returned on it")

  if (new Set(input.items.map((i) => i.id)).size !== input.items.length) throw new MedusaError(MedusaError.Types.INVALID_DATA, "The same product is listed twice on this return")
  const refundLines = input.items.map((line) => {
    const item = order.items.find((i) => i.id === line.id)
    if (!item) throw new MedusaError(MedusaError.Types.INVALID_DATA, "That product is not on this receipt")
    if (line.quantity > item.returnable) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, `Only ${item.returnable} of "${item.title}" can still be returned`)
    return { lineTotal: item.line_total, remaining: item.remaining, quantity: line.quantity }
  })
  // never more than was paid and not yet refunded
  const amount = refundTotal(refundLines, order.paid, order.refunded)
  if (input.refund_by === "due" && amount > order.due_left)
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, order.due_left > 0 ? `Only ৳${order.due_left} is still owed on this sale, and this return is worth ৳${amount}. Give the money back as cash instead.` : "Nothing is owed on this sale. Give the money back as cash, bKash or card.")

  const [location] = await container.resolve(Modules.STOCK_LOCATION).listStockLocations({}, { take: 1 })
  if (!location) throw new MedusaError(MedusaError.Types.NOT_FOUND, "No stock location is set up. Run the store setup first.")

  const by = staffId || undefined
  const { result: change } = await beginReturnOrderWorkflow(container).run({ input: { order_id: order.id, location_id: location.id, created_by: by } })
  const return_id = (change as any).return_id as string
  await requestItemReturnWorkflow(container).run({ input: { return_id, items: input.items.map((i) => ({ id: i.id, quantity: i.quantity, internal_note: input.note || undefined })) } })
  await confirmReturnRequestWorkflow(container).run({ input: { return_id, confirmed_by: by } as any })
  // the items are in the cashier's hands, so they are received straight away; this is what puts stock back
  await beginReceiveReturnWorkflow(container).run({ input: { return_id, created_by: by } })
  await receiveItemReturnRequestWorkflow(container).run({ input: { return_id, items: input.items.map((i) => ({ id: i.id, quantity: i.quantity })) } })
  await confirmReturnReceiveWorkflow(container).run({ input: { return_id, confirmed_by: by } as any })

  // The items are back at this point. If recording the money fails the return still stands, so say so instead of failing.
  let warning: string | undefined
  if (amount > 0) {
    try {
      const { data: fresh } = await query.graph({ entity: "order", fields: ["payment_collections.payments.id", "payment_collections.payments.amount", "payment_collections.payments.captured_at", "payment_collections.payments.refunds.amount"], filters: { id: order.id } })
      let left = amount
      for (const p of ((fresh[0] as any).payment_collections || []).flatMap((pc: any) => pc.payments || [])) {
        if (!p.captured_at || left <= 0) continue
        const room = Number(p.amount) - ((p.refunds || []) as any[]).reduce((r, x) => r + Number(x.amount), 0)
        const part = Math.min(left, room)
        if (part <= 0) continue
        await refundPaymentWorkflow(container).run({ input: { payment_id: p.id, amount: part, created_by: by } })
        left -= part
      }
    } catch (e: any) {
      warning = `Items returned, but the refund of ৳${amount} was not recorded: ${e.message}. Open the order to record it.`
      container.resolve(ContainerRegistrationKeys.LOGGER).error(`[counter] return ${order.id}: ${e.message}`)
    }
  }
  // a damaged piece must not be sold again: it comes straight off the shelf as a write-off, so its cost is counted as a loss
  const unwritten: string[] = []
  let damaged = 0
  for (const line of input.items.filter((i) => i.damaged)) {
    const item = order.items.find((i) => i.id === line.id)!
    try {
      if (!item.variant_id) throw new Error("the product is gone")
      await writeOff(container, { variant_id: item.variant_id, quantity: line.quantity, reason: "damaged", note: `Returned damaged on KC-${order.display_id}` }, staffId)
      damaged += line.quantity
    } catch (e: any) {
      unwritten.push(item.title)
      container.resolve(ContainerRegistrationKeys.LOGGER).warn(`[counter] return ${order.id}, damaged ${item.title}: ${e.message}`)
    }
  }
  if (unwritten.length) warning = [warning, `Not written off as damaged (their stock is not counted): ${unwritten.join(", ")}. Keep them away from the shelf.`].filter(Boolean).join(" ")
  const full = await getOrder(container, order.id)
  await setOrderMeta(container, full!, {
    kc_returns: [...((full!.metadata?.kc_returns as any[]) || []), { at: new Date().toISOString(), amount, by: input.refund_by, staff: staffId || null, note: input.note || null, items: input.items }],
  })
  // the points the sale earned: the refunded share goes back (the customer could turn them into a voucher)
  const pointsBack = await reversePointsForReturn(container, { phone: (full!.metadata?.kc_phone as string) || full!.shipping_address?.phone, order_id: order.id, display_id: order.display_id, refundTaka: amount, actor: staffId || null }).catch(() => 0)
  return { order_id: order.id, display_id: order.display_id, refunded: amount, refund_by: input.refund_by, warning, damaged, points_taken_back: pointsBack }
}

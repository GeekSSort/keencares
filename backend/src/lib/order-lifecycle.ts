/**
 * The life of a website order, written down once.
 *
 * Before this file the stage of an order was worked out in several places (the cod queue, the dashboard, the risk card, the tracking page) from
 * four separate facts (`order.status`, `metadata.kc_confirmation`, `metadata.kc_courier.status` and the fulfillment's `delivered_at`), and the
 * rules about which change is allowed lived in `if`s spread over the webhook, the 30-minute job, the confirm route, the booking route and the
 * hand-marking route. They disagreed: a late Steadfast webhook could move a delivered parcel back to "in transit" (and the job then texted
 * "delivered" again), an order cancelled on Medusa's own screen was still counted as "to confirm" on the dashboard, and a double click on Book
 * called the courier twice.
 *
 *   pending ──confirm──▶ confirmed ──book──▶ booked ──▶ in_transit ──▶ delivered      (courier or staff)
 *      │                    │                  │            │
 *      └──────cancel────────┘                  └────────────┴──▶ returned             (the courier cancelled or returned it)
 *      cancel is allowed only while no parcel exists; `cancelled` is also what Medusa's own order screen says (`status === "canceled"`).
 *
 * Pure: no container, no database. The routes, the job and the webhook ask this file what to do and then do the writing. The only state is
 * the per-order lock at the bottom (in memory, like the rate limiter: the shop is one server).
 */

export type Stage = "pending" | "confirmed" | "booked" | "in_transit" | "delivered" | "returned" | "cancelled"

/** What the couriers report, mapped to one vocabulary (`couriers.ts`). */
export type CourierStatus = "booked" | "in_transit" | "delivered" | "cancelled"

type OrderLike = {
  status?: string | null
  metadata?: { kc_confirmation?: string; kc_courier?: { status?: string } | null; kc_restocked?: unknown } | null
  fulfillments?: { delivered_at?: unknown }[] | null
}

/** The one answer to "where is this order". Cancelled on the desk or on Medusa's own screen is `cancelled`; delivered beats a parcel's earlier steps. */
export function stageOf(o: OrderLike): Stage {
  const m = o.metadata || {}
  if (o.status === "canceled" || m.kc_confirmation === "cancelled") return "cancelled"
  const courier = m.kc_courier?.status
  if (courier === "delivered" || (o.fulfillments || []).some((f) => f.delivered_at)) return "delivered"
  if (courier) {
    if (courier === "cancelled" || courier === "returned") return "returned"
    if (courier === "booked") return "booked"
    return "in_transit" // "in_transit" and any status a courier invented
  }
  return m.kc_confirmation === "confirmed" ? "confirmed" : "pending"
}

/** The Order desk's lists. Every stage but `delivered` is on one: a stage no list takes drops its orders off the desk without a word. */
export const DESK_LISTS: Record<"to_confirm" | "to_ship" | "in_transit" | "returned" | "cancelled", Stage[]> = {
  to_confirm: ["pending"],
  to_ship: ["confirmed"],
  in_transit: ["booked", "in_transit"],
  returned: ["returned"],
  cancelled: ["cancelled"],
}

/** The order card's words for `stageOf`. A parcel handed over by hand has a fulfillment but no courier record: still "shipped". */
export function cardStage(o: OrderLike): "placed" | "confirmed" | "shipped" | "delivered" | "returned" | "cancelled" {
  const stage = stageOf(o)
  if (stage === "cancelled" || stage === "delivered" || stage === "returned") return stage
  if (stage === "booked" || stage === "in_transit" || o.fulfillments?.length) return "shipped"
  return stage === "confirmed" ? "confirmed" : "placed"
}

export type CourierMove = "apply" | "same" | "blocked"

/**
 * May an order whose parcel says `from` take the courier's new status `to`?
 *  - `same`: nothing to do (only the courier's own words may be refreshed);
 *  - `blocked`: ignore it. Delivered and returned are final for a courier report (the 30-minute job already skipped both; the webhook did not,
 *    so a late "in transit" reopened a delivered order and the job then delivered it a second time, texting the customer again). Nothing
 *    goes back to "booked". An order with no parcel has nothing to update.
 *  - A member of staff (`by: "staff"`) may still mark a returned parcel delivered by hand: the courier may have got it to the customer after all.
 */
export function courierMove(from: string | undefined | null, to: CourierStatus, by: "courier" | "staff" = "courier"): CourierMove {
  if (!from) return "blocked"
  if (from === to) return "same"
  if (from === "delivered") return "blocked"
  if (from === "cancelled" || from === "returned") return by === "staff" && to === "delivered" ? "apply" : "blocked"
  if (to === "booked") return "blocked"
  return "apply"
}

export type Verdict = { ok: true } | { ok: false; reason: string }

/** May a parcel be booked now? A pending order may: booking confirms it (staff book straight after the call). */
export function canBook(o: OrderLike): Verdict {
  if (stageOf(o) === "cancelled") return { ok: false, reason: "Order is cancelled" }
  if (o.metadata?.kc_courier) return { ok: false, reason: "Parcel already booked" }
  return { ok: true }
}

/**
 * A parcel the courier has accepted but whose recording did not finish (the order was not shipped in the shop's books, or its tracking SMS was
 * not sent). Book again finishes it WITHOUT calling the courier a second time: before, a failure after the courier call left no record, and the
 * next Book created a second parcel (two riders collecting the same COD).
 */
export function resumableBooking(o: OrderLike & { metadata?: { kc_courier?: { status?: string; fulfillment_id?: string | null } | null } | null }): boolean {
  const c = o.metadata?.kc_courier
  return !!c && c.status === "booked" && !c.fulfillment_id && stageOf(o) !== "cancelled"
}

/** May the order be cancelled now? Not once a parcel exists (a fulfillment, or a courier record). */
export function canCancel(o: OrderLike): Verdict {
  if ((o.fulfillments || []).length || o.metadata?.kc_courier) return { ok: false, reason: "Order is already with the courier" }
  return { ok: true }
}

/** May staff mark it delivered by hand? Not when cancelled, not twice. */
export function canMarkDelivered(o: OrderLike): Verdict {
  if (stageOf(o) === "cancelled") return { ok: false, reason: "Order is cancelled" }
  if (o.metadata?.kc_courier?.status === "delivered") return { ok: false, reason: "Order is already delivered" }
  // the pieces are counted on the shelf again: delivering them too would be the same goods in two places
  if (o.metadata?.kc_restocked) return { ok: false, reason: "The goods were put back on the shelf. Undo that first." }
  return { ok: true }
}

/** May the pieces of this parcel be put back on the shelf? Only a parcel that came back, and only once. */
export function canRestock(o: OrderLike): Verdict {
  if (stageOf(o) !== "returned") return { ok: false, reason: "Only a parcel the courier returned or cancelled can be put back" }
  if (o.metadata?.kc_restocked) return { ok: false, reason: "These goods are already back on the shelf" }
  return { ok: true }
}

export type RestockLine = { variant_id: string; quantity: number; title: string }
export type ParcelItem = { variant_id?: string | null; title?: string | null; product_title?: string | null; detail?: { fulfilled_quantity?: unknown; return_received_quantity?: unknown } | null }

/**
 * What really left the shelf for this parcel and has not come back another way: the pieces a fulfillment took, less any received through a
 * return. A product whose stock is not counted is only named: adding to it would start counting it, at the wrong number.
 */
export function restockLines(items: ParcelItem[], counted: (variantId: string) => boolean): { lines: RestockLine[]; uncounted: string[] } {
  const lines: RestockLine[] = []
  const uncounted: string[] = []
  for (const i of items) {
    const quantity = Number(i.detail?.fulfilled_quantity || 0) - Number(i.detail?.return_received_quantity || 0)
    if (!i.variant_id || quantity <= 0) continue
    const title = i.product_title || i.title || "Product"
    if (!counted(i.variant_id)) uncounted.push(title)
    else lines.push({ variant_id: i.variant_id, quantity, title })
  }
  return { lines, uncounted }
}

// ---------------------------------------------------------------------------------------------------------------------------------------
// One change at a time per order. A courier's webhook, the 30-minute job, a staff click on Book and a customer's tap on Cancel used to run
// side by side, each reading the order, deciding, then writing: two of them could both see "not delivered yet" and both text the customer,
// or both book a parcel, or a cancel could read "no fulfillment yet" while a booking was creating one. Now they queue here, and each one
// reads the order again once it is its turn.

const tails = new Map<string, Promise<unknown>>()

/** Runs `work` after every earlier piece of work on the same order has finished (whether it worked or threw). Other orders are not held up. */
export function withOrderLock<T>(orderId: string, work: () => Promise<T>): Promise<T> {
  const before = tails.get(orderId) ?? Promise.resolve()
  const run = before.then(work) // `before` is a tail that never rejects, so an earlier failure cannot stop this piece of work; its error stays its caller's
  const tail = run.then(
    () => undefined,
    () => undefined
  )
  tails.set(orderId, tail)
  void tail.then(() => {
    if (tails.get(orderId) === tail) tails.delete(orderId)
  })
  return run
}

/** For tests: how many orders have work queued. */
export const ordersLocked = () => tails.size

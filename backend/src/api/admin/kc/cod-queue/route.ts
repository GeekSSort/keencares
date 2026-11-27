import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { isCounterOrder } from "../../../../lib/counter-rules"
import { courierEnabled } from "../../../../lib/couriers"
import { ORDER_FIELDS } from "../../../../lib/orders"
import { readOldOpenOrders, readOrders } from "../../../../lib/order-feed"
import { DESK_LISTS, stageOf, type Stage } from "../../../../lib/order-lifecycle"

/** Orders waiting for a phone call / confirmation, and confirmed orders waiting for a courier. */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const since = new Date(Date.now() - 1000 * 60 * 60 * 24 * 30)
  // every order of the last 30 days, counter sales included: they are the bulk of the list and are filtered out below,
  // so a fixed cap (it was 300) pushed the website orders still waiting for a call or a courier off the desk
  const recent = await readOrders(req.scope, { fields: ORDER_FIELDS, filters: { created_at: { $gte: since } } })
  // plus the open ones older than that: an order nobody confirmed, or a parcel not delivered, must not vanish from the desk on day 31
  const data = [...recent, ...(await readOldOpenOrders(req.scope, since, ORDER_FIELDS))]
  // counter sales are finished at the till; they never need a call or a courier
  const rows = data.filter((o: any) => !isCounterOrder(o)).map((o: any) => ({
    id: o.id,
    display_id: o.display_id,
    created_at: o.created_at,
    name: [o.shipping_address?.first_name, o.shipping_address?.last_name].filter(Boolean).join(" "),
    phone: o.shipping_address?.phone,
    city: o.shipping_address?.city,
    total: o.total,
    // what to read back to the customer on the call
    items: ((o.items || []) as any[]).map((i) => `${i.quantity} × ${i.product_title || i.title}`),
    address: [o.shipping_address?.address_1, o.shipping_address?.address_2].filter(Boolean).join(", "),
    // cancelled on the desk (metadata) or on Medusa's own order screen (status)
    confirmation: o.status === "canceled" ? "cancelled" : o.metadata?.kc_confirmation || "pending",
    // the same answer the dashboard and the order card give (lib/order-lifecycle.ts); the lists below are cut by it
    stage: stageOf(o),
    // set at checkout by the website or the phone app; orders from before that have none
    source: o.metadata?.kc_source || null,
    payment: o.metadata?.kc_payment || "cod",
    courier: o.metadata?.kc_courier || null,
  }))
  const on = (stages: Stage[]) => rows.filter((r) => stages.includes(r.stage))
  res.json({
    // which couriers are switched on with keys (admin Courier settings or .env); the list offers a Book button only for those
    couriers: { steadfast: await courierEnabled(req.scope, "steadfast"), pathao: await courierEnabled(req.scope, "pathao"), carrybee: await courierEnabled(req.scope, "carrybee") },
    to_confirm: on(DESK_LISTS.to_confirm),
    to_ship: on(DESK_LISTS.to_ship),
    in_transit: on(DESK_LISTS.in_transit),
    returned: on(DESK_LISTS.returned),
    cancelled: on(DESK_LISTS.cancelled),
  })
}

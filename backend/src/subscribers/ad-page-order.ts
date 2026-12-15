import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { getOrder, orderPhone } from "../lib/orders"
import { kc } from "../lib/kc-service"
import { metaOf } from "../lib/order-meta"

/** An order placed on an ad page: the number's "didn't finish" row on that page becomes "ordered", so it leaves the call list. Never throws. */
export default async function adPageOrder({ event, container }: SubscriberArgs<{ id: string }>) {
  try {
    const order = await getOrder(container, event.data.id)
    const pageId = metaOf(order).kc_ad_page
    const phone = metaOf(order).kc_phone || (order ? orderPhone(order) : null)
    if (!order || !pageId || !phone) return
    const rows = (await kc(container).listAdLeads({ ad_page_id: pageId, phone }, { take: 10 })) as any[]
    for (const r of rows) if (r.status !== "ordered") await kc(container).updateAdLeads({ id: r.id, status: "ordered", order_id: order.id } as any)
  } catch (e) {
    console.log(`[ad-page-order] ${(e as Error).message}`)
  }
}

export const config: SubscriberConfig = { event: "order.placed" }

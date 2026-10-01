import { listOrders } from "@lib/data/orders"
import OrderOverview from "@modules/account/components/order-overview"
import { LargeTitle } from "@modules/mobile/list"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = { title: "Orders", description: "Your KeenCares orders." }

export default async function Orders() {
  const orders = await listOrders(50)
  if (!orders) notFound()
  return (
    <div className="w-full" data-testid="orders-page-wrapper">
      <LargeTitle title="Orders" sub={orders.length ? `${orders.length} order${orders.length === 1 ? "" : "s"}` : undefined} className="-mx-4" />
      <h2 className="kc-shout mb-4 hidden text-[44px] leading-none small:block">Your orders</h2>
      <OrderOverview orders={orders} />
    </div>
  )
}

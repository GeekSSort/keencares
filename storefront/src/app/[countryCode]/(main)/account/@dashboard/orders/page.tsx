import { listOrders } from "@lib/data/orders"
import OrderOverview from "@modules/account/components/order-overview"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export const metadata: Metadata = { title: "Orders", description: "Your KeenCares orders." }

export default async function Orders() {
  const orders = await listOrders(50)
  if (!orders) notFound()
  return (
    <div className="w-full" data-testid="orders-page-wrapper">
      <h2 className="kc-shout mb-4 text-[44px] leading-none">Your orders</h2>
      <OrderOverview orders={orders} />
    </div>
  )
}

import { retrieveCustomer } from "@lib/data/customer"
import { retrieveOrder } from "@lib/data/orders"
import OrderDetailsTemplate from "@modules/order/templates/order-details-template"
import { Metadata } from "next"
import { notFound } from "next/navigation"
import { getT } from "@lib/i18n/server"

type Props = {
  params: Promise<{ id: string }>
}

// Medusa returns any order by its id, so check it belongs to the signed-in customer.
async function ownOrder(id: string) {
  const [order, customer] = await Promise.all([retrieveOrder(id).catch(() => null), retrieveCustomer()])
  return order && customer && order.customer_id === customer.id ? order : null
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params
  const order = await ownOrder(params.id)

  if (!order) {
    notFound()
  }

  return {
    title: `${(await getT())("Order", "অর্ডার")} #${order.display_id}`,
    description: `View your order`,
  }
}

export default async function OrderDetailPage(props: Props) {
  const params = await props.params
  const order = await ownOrder(params.id)

  if (!order) {
    notFound()
  }

  return <OrderDetailsTemplate order={order} />
}

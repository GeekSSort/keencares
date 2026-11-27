import { Metadata } from "next"

import Overview from "@modules/account/components/overview"
import { notFound } from "next/navigation"
import { retrieveCustomer } from "@lib/data/customer"
import { countOrders, listOrders } from "@lib/data/orders"
import { getT } from "@lib/i18n/server"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("Account", "অ্যাকাউন্ট"), description: "Overview of your account activity." }
}

export default async function OverviewTemplate() {
  const customer = await retrieveCustomer().catch(() => null)
  // Next renders both account slots on every visit; a signed-out visitor sees the sign-in slot, so stop before asking the backend for
  // orders (an uncached call that can only fail for a visitor with no login)
  if (!customer) {
    notFound()
  }
  const [orders, total] = await Promise.all([listOrders().catch(() => null), countOrders()])

  return <Overview customer={customer} orders={orders || null} orderCount={total} ordersFailed={orders === null} />
}

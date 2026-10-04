import { listOrders } from "@lib/data/orders"
import { getT } from "@lib/i18n/server"
import OrderOverview from "@modules/account/components/order-overview"
import { LargeTitle } from "@modules/mobile/list"
import { Metadata } from "next"
import { notFound } from "next/navigation"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return { title: t("Orders", "অর্ডার"), description: "Your KeenCares orders." }
}

export default async function Orders() {
  const orders = await listOrders(50)
  if (!orders) notFound()
  const t = await getT()
  return (
    <div className="w-full" data-testid="orders-page-wrapper">
      <LargeTitle title={t("Orders", "অর্ডার")} sub={orders.length ? t(`${orders.length} order${orders.length === 1 ? "" : "s"}`, `${orders.length}টি অর্ডার`) : undefined} className="-mx-4" />
      <h2 className="kc-shout mb-4 hidden text-[44px] leading-none small:block">{t("Your orders", "আপনার অর্ডার")}</h2>
      <OrderOverview orders={orders} />
    </div>
  )
}

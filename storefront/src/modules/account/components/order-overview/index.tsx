import { getT } from "@lib/i18n/server"
import { pillClass } from "@modules/common/components/pill"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import OrderRow, { OrderListRow } from "../order-row"

const OrderOverview = async ({ orders }: { orders: HttpTypes.StoreOrder[] }) => {
  const t = await getT()
  if (orders?.length) {
    return (
      <>
        <ul className="overflow-hidden rounded-2xl bg-white small:hidden [&>*+*]:border-t [&>*+*]:border-blk-ink/10">
          {orders.map((o) => <li key={o.id}><OrderListRow order={o} t={t} /></li>)}
        </ul>
        <ul className="hidden gap-3 small:grid">
          {orders.map((o, i) => <li key={o.id}><OrderRow order={o} index={i} t={t} /></li>)}
        </ul>
      </>
    )
  }
  return (
    <div className="rounded-2xl bg-white px-6 py-10 text-center small:rounded-[28px] small:border-2 small:border-dashed small:border-blk-ink/30 small:bg-transparent small:p-10" data-testid="no-orders-container">
      <Icon name="box" size={48} className="mx-auto text-blk-ink/70 small:text-inherit" />
      <p className="mt-2 text-[20px] font-bold small:hidden">{t("No orders yet", "এখনো কোনো অর্ডার নেই")}</p>
      <p className="kc-shout hidden text-[36px] small:block">{t("No orders yet", "এখনো কোনো অর্ডার নেই")}</p>
      <p className="mt-1 text-[16px] text-blk-ink/70 small:hidden">{t("When you order, you can follow it here step by step.", "অর্ডার করলে এখানে ধাপে ধাপে দেখতে পাবেন।")}</p>
      <p className="hidden text-blk-ink/70 small:block">{t("When you order, you can follow it here step by step.", "অর্ডার করলে এখানে ধাপে ধাপে দেখতে পাবেন।")}</p>
      <LocalizedClientLink href="/store" className={pillClass({ variant: "ink", size: "btn", className: "mt-5" })} data-testid="continue-shopping-button">{t("Start shopping", "কেনাকাটা শুরু করুন")}</LocalizedClientLink>
    </div>
  )
}

export default OrderOverview

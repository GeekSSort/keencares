import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import OrderRow, { OrderListRow } from "../order-row"

const OrderOverview = ({ orders }: { orders: HttpTypes.StoreOrder[] }) => {
  if (orders?.length) {
    return (
      <>
        <ul className="overflow-hidden rounded-2xl bg-white small:hidden [&>*+*]:border-t [&>*+*]:border-blk-ink/10">
          {orders.map((o) => <li key={o.id}><OrderListRow order={o} /></li>)}
        </ul>
        <ul className="hidden gap-3 small:grid">
          {orders.map((o, i) => <li key={o.id}><OrderRow order={o} index={i} /></li>)}
        </ul>
      </>
    )
  }
  return (
    <div className="rounded-2xl bg-white px-6 py-10 text-center small:rounded-[28px] small:border-2 small:border-dashed small:border-blk-ink/30 small:bg-transparent small:p-10" data-testid="no-orders-container">
      <Icon name="box" size={48} className="mx-auto text-blk-ink/40 small:text-inherit" />
      <p className="mt-2 text-[20px] font-bold small:hidden">No orders yet</p>
      <p className="kc-shout hidden text-[36px] small:block">No orders yet</p>
      <p className="mt-1 text-[15px] text-blk-ink/60 small:hidden">When you order, you can follow it here step by step.</p>
      <p className="hidden text-blk-ink/70 small:block">When you order, you can follow it here step by step.</p>
      <LocalizedClientLink href="/store" className="mt-5 inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-ink px-6 font-bold text-white" data-testid="continue-shopping-button">Start shopping</LocalizedClientLink>
    </div>
  )
}

export default OrderOverview

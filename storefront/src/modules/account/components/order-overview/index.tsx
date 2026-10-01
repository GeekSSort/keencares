import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import OrderRow from "../order-row"

const OrderOverview = ({ orders }: { orders: HttpTypes.StoreOrder[] }) => {
  if (orders?.length) {
    return (
      <ul className="grid gap-3">
        {orders.map((o, i) => <li key={o.id}><OrderRow order={o} index={i} /></li>)}
      </ul>
    )
  }
  return (
    <div className="rounded-[28px] border-2 border-dashed border-blk-ink/30 p-10 text-center" data-testid="no-orders-container">
      <Icon name="box" size={48} className="mx-auto" />
      <p className="kc-shout text-[36px]">No orders yet</p>
      <p className="text-blk-ink/70">When you order, you can follow it here step by step.</p>
      <LocalizedClientLink href="/store" className="mt-5 inline-flex h-12 items-center rounded-full border-2 border-blk-ink bg-blk-ink px-6 font-bold text-white" data-testid="continue-shopping-button">Start shopping</LocalizedClientLink>
    </div>
  )
}

export default OrderOverview

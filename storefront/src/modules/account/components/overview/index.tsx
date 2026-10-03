import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import { ListGroup, ListRow, LargeTitle } from "@modules/mobile/list"
import OrderRow, { orderStage } from "../order-row"
import { HelpGroups, SignOutRow, ThemeRows } from "../phone-menu"

const Overview = ({ customer, orders }: { customer: HttpTypes.StoreCustomer | null; orders: HttpTypes.StoreOrder[] | null }) => {
  const list = orders || []
  const active = list.filter((o) => ["Placed", "Confirmed", "On the way"].includes(orderStage(o).label)).length
  const completion = getProfileCompletion(customer)
  const tiles = [
    { label: "Orders", value: list.length, bg: "bg-blk-lime", href: "/account/orders" },
    { label: "On the way", value: active, bg: "bg-blk-paper", href: "/account/orders" },
    { label: "Addresses", value: customer?.addresses?.length || 0, bg: "bg-blk-paper", href: "/account/addresses" },
    { label: "Profile", value: `${completion}%`, bg: "bg-blk-lime", href: "/account/profile" },
  ]
  return (
    <>
      <PhoneOverview customer={customer} orders={list} active={active} completion={completion} />
      <DesktopOverview customer={customer} list={list} tiles={tiles} completion={completion} />
    </>
  )
}

/** Phones: an iOS settings-style Account screen. */
function PhoneOverview({ customer, orders, active, completion }: { customer: HttpTypes.StoreCustomer | null; orders: HttpTypes.StoreOrder[]; active: number; completion: number }) {
  const name = [customer?.first_name, customer?.last_name].filter(Boolean).join(" ") || "Your profile"
  const email = customer?.email && !customer.email.endsWith("@phone.invalid") ? customer.email : ""
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-7 small:hidden">
      <LargeTitle title="Account" className="-mx-4 -mb-3" />
      <LocalizedClientLink href="/account/profile" className="flex items-center gap-3.5 rounded-[20px] border-2 border-blk-ink bg-white px-4 py-3.5 shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-colors active:bg-blk-paper">
        <span className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-full bg-blk-green text-[24px] font-bold text-white">
          {customer?.first_name?.[0]?.toUpperCase() || <Icon name="user" size={26} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[20px] font-semibold leading-tight">{name}</span>
          <span className="mt-0.5 block truncate text-[16px] text-blk-ink/70">{customer?.phone || email || "Add your details"}</span>
        </span>
        <Icon name="forward" size={18} className="shrink-0 text-blk-ink/70" />
      </LocalizedClientLink>

      <ListGroup title="Orders">
        <ListRow title="My orders" icon="box" tint="bg-blk-green text-white" href="/account/orders" value={orders.length || undefined} subtitle={active ? `${active} on the way` : undefined} />
        <ListRow title="Track an order" icon="pin" tint="bg-blk-green text-white" href="/track" />
        <ListRow title="Bundle offers" icon="gift" tint="bg-blk-lime text-blk-ink" href="/bundles" />
      </ListGroup>

      <ListGroup title="Account" footer={completion < 100 ? "Add your name, e-mail and address to check out faster." : undefined}>
        <ListRow title="Addresses" icon="pin" tint="bg-blk-ink text-white" href="/account/addresses" value={customer?.addresses?.length || undefined} />
        <ListRow title="Profile" icon="user" tint="bg-blk-green text-white" href="/account/profile" value={completion < 100 ? `${completion}%` : undefined} />
      </ListGroup>

      <ThemeRows />
      <HelpGroups />
      <SignOutRow />
    </div>
  )
}

type Tile = { label: string; value: number | string; bg: string; href: string }

function DesktopOverview({ customer, list, tiles, completion }: { customer: HttpTypes.StoreCustomer | null; list: HttpTypes.StoreOrder[]; tiles: Tile[]; completion: number }) {
  return (
    <div data-testid="overview-page-wrapper" className="hidden gap-8 small:grid">
      <span className="sr-only" data-testid="welcome-message" data-value={customer?.first_name}>Hello {customer?.first_name}</span>
      <ul className="grid grid-cols-2 gap-3 medium:grid-cols-4">
        {tiles.map((t, i) => (
          <li key={t.label}>
            <LocalizedClientLink href={t.href} className={`block rounded-[24px] border-2 border-blk-ink ${t.bg} p-4 transition-transform duration-300 hover:-translate-y-1 hover:-rotate-1 motion-safe:animate-kc-pop`} style={{ animationDelay: `${i * 70}ms` }}>
              <span className="kc-shout block text-[44px] leading-none">{t.value}</span>
              <span className="text-[14px] font-bold">{t.label}</span>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>

      {completion < 100 && (
        <LocalizedClientLink href="/account/profile" className="flex items-center justify-between gap-3 rounded-[24px] border-2 border-dashed border-blk-ink/40 p-4 text-[16px] font-bold hover:border-blk-ink">
          <span className="inline-flex items-center gap-2"><Icon name="pencil" size={18} className="shrink-0" />Add your name, email and address to check out faster</span>
          <span aria-hidden>→</span>
        </LocalizedClientLink>
      )}

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="kc-shout text-[36px] leading-none">Recent orders</h2>
          {list.length > 0 && <LocalizedClientLink href="/account/orders" className="text-[14px] font-bold underline underline-offset-4">See all</LocalizedClientLink>}
        </div>
        <ul className="grid gap-3" data-testid="orders-wrapper">
          {list.length ? (
            list.slice(0, 4).map((o, i) => <li key={o.id}><OrderRow order={o} index={i} /></li>)
          ) : (
            <li className="rounded-[24px] border-2 border-dashed border-blk-ink/30 p-8 text-center" data-testid="no-orders-message">
              <Icon name="bag" size={40} className="mx-auto" />
              <p className="text-[16px] font-black">No orders yet</p>
              <LocalizedClientLink href="/store" className="mt-4 inline-flex h-11 items-center rounded-full border-2 border-blk-ink bg-blk-ink px-5 font-bold text-white">Start shopping</LocalizedClientLink>
            </li>
          )}
        </ul>
      </section>

      <section className="grid grid-cols-2 gap-3 medium:grid-cols-3">
        <LocalizedClientLink href="/track" className="rounded-[24px] border-2 border-blk-ink bg-white p-4 font-black transition-transform hover:-translate-y-0.5"><Icon name="pin" size={20} className="mb-1.5 block" />Track an order</LocalizedClientLink>
        <LocalizedClientLink href="/bundles" className="rounded-[24px] border-2 border-blk-ink bg-blk-lime p-4 font-black transition-transform hover:-translate-y-0.5"><Icon name="gift" size={20} className="mb-1.5 block" />Bundle offers</LocalizedClientLink>
        <LocalizedClientLink href="/store" className="col-span-2 rounded-[24px] border-2 border-blk-ink bg-white p-4 font-black transition-transform hover:-translate-y-0.5 medium:col-span-1"><Icon name="bag" size={20} className="mb-1.5 block" />Shop all products</LocalizedClientLink>
      </section>
    </div>
  )
}

const getProfileCompletion = (customer: HttpTypes.StoreCustomer | null) => {
  if (!customer) return 0
  let n = 0
  if (customer.first_name && customer.last_name) n++
  if (customer.email && !customer.email.endsWith("@phone.invalid")) n++
  if (customer.phone) n++
  if (customer.addresses?.length) n++
  return Math.round((n / 4) * 100)
}

export default Overview

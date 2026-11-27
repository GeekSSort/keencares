import { T } from "@lib/i18n"
import { getT } from "@lib/i18n/server"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { Icon } from "@modules/common/icons/kc-icons"
import { ListGroup, ListRow, LargeTitle } from "@modules/mobile/list"
import OrderRow, { orderStage } from "../order-row"
import { HelpGroups, SignOutRow, ThemeRows } from "../phone-menu"

/**
 * `orderCount` is the customer's real number of orders (the list holds only the newest 10); `ordersFailed` says the list could not be read, so the page
 * shows a dash and a message instead of "No orders yet", which would tell a customer with orders that they have none.
 */
const Overview = async ({ customer, orders, orderCount = null, ordersFailed = false }: { customer: HttpTypes.StoreCustomer | null; orders: HttpTypes.StoreOrder[] | null; orderCount?: number | null; ordersFailed?: boolean }) => {
  const t = await getT()
  const list = orders || []
  const active = list.filter((o) => ["Placed", "Confirmed", "On the way"].includes(orderStage(o).label)).length
  const completion = getProfileCompletion(customer)
  const tiles = [
    { label: t("Orders", "অর্ডার"), value: ordersFailed ? "–" : orderCount ?? list.length, bg: "bg-blk-lime", href: "/account/orders" },
    { label: t("On the way", "পথে আছে"), value: active, bg: "bg-blk-paper", href: "/account/orders" },
    { label: t("Addresses", "ঠিকানা"), value: customer?.addresses?.length || 0, bg: "bg-blk-paper", href: "/account/addresses" },
    { label: t("Profile", "প্রোফাইল"), value: `${completion}%`, bg: "bg-blk-lime", href: "/account/profile" },
  ]
  return (
    <>
      <PhoneOverview customer={customer} orders={list} active={active} completion={completion} t={t} />
      <DesktopOverview customer={customer} list={list} tiles={tiles} completion={completion} t={t} ordersFailed={ordersFailed} />
    </>
  )
}

/** Phones: an iOS settings-style Account screen. */
function PhoneOverview({ customer, orders, active, completion, t }: { customer: HttpTypes.StoreCustomer | null; orders: HttpTypes.StoreOrder[]; active: number; completion: number; t: T }) {
  const name = [customer?.first_name, customer?.last_name].filter(Boolean).join(" ") || t("Your profile", "আপনার প্রোফাইল")
  const email = customer?.email && !customer.email.endsWith("@phone.invalid") ? customer.email : ""
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-7 small:hidden">
      <LargeTitle title={t("Account", "অ্যাকাউন্ট")} className="-mx-4 -mb-3" />
      <LocalizedClientLink href="/account/profile" className="flex items-center gap-3.5 rounded-[20px] border-2 border-blk-ink bg-white px-4 py-3.5 shadow-[4px_4px_0_rgb(var(--kc-shadow))] transition-colors active:bg-blk-paper">
        <span className="flex h-[58px] w-[58px] shrink-0 items-center justify-center rounded-full bg-blk-green text-[24px] font-bold text-white">
          {customer?.first_name?.[0]?.toUpperCase() || <Icon name="user" size={26} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[20px] font-semibold leading-tight">{name}</span>
          <span className="mt-0.5 block truncate text-[16px] text-blk-ink/70">{customer?.phone || email || t("Add your details", "আপনার তথ্য দিন")}</span>
        </span>
        <Icon name="forward" size={18} className="shrink-0 text-blk-ink/70" />
      </LocalizedClientLink>

      <ListGroup title={t("Orders", "অর্ডার")}>
        <ListRow title={t("Your shelf", "আপনার শেলফ")} icon="pill" tint="bg-blk-green text-white" href="/account/shelf" subtitle={t("Days left on what you bought", "যা কিনেছেন তার কত দিন বাকি")} />
        <ListRow title={t("My orders", "আমার অর্ডার")} icon="box" tint="bg-blk-green text-white" href="/account/orders" value={orders.length || undefined} subtitle={active ? t(`${active} on the way`, `${active}টি পথে আছে`) : undefined} />
        <ListRow title={t("Loyalty points", "লয়ালটি পয়েন্ট")} icon="gift" tint="bg-blk-lime text-blk-ink" href="/account/loyalty" subtitle={t("Earned on delivered orders", "ডেলিভারি হওয়া অর্ডারে অর্জিত")} />
        <ListRow title={t("Track an order", "অর্ডার ট্র্যাক করুন")} icon="pin" tint="bg-blk-green text-white" href="/track" />
        <ListRow title={t("Bundle offers", "বান্ডেল অফার")} icon="gift" tint="bg-blk-lime text-blk-ink" href="/bundles" />
      </ListGroup>

      <ListGroup title={t("Account", "অ্যাকাউন্ট")} footer={completion < 100 ? t("Add your name, e-mail and address to check out faster.", "নাম, ইমেইল ও ঠিকানা দিয়ে রাখুন, অর্ডার করা সহজ হবে।") : undefined}>
        <ListRow title={t("Addresses", "ঠিকানা")} icon="pin" tint="bg-blk-ink text-white" href="/account/addresses" value={customer?.addresses?.length || undefined} />
        <ListRow title={t("Profile", "প্রোফাইল")} icon="user" tint="bg-blk-green text-white" href="/account/profile" value={completion < 100 ? `${completion}%` : undefined} />
      </ListGroup>

      <ThemeRows />
      <HelpGroups />
      <SignOutRow />
    </div>
  )
}

type Tile = { label: string; value: number | string; bg: string; href: string }

function DesktopOverview({ customer, list, tiles, completion, t, ordersFailed = false }: { customer: HttpTypes.StoreCustomer | null; list: HttpTypes.StoreOrder[]; tiles: Tile[]; completion: number; t: T; ordersFailed?: boolean }) {
  return (
    <div data-testid="overview-page-wrapper" className="hidden gap-8 small:grid">
      <span className="sr-only" data-testid="welcome-message" data-value={customer?.first_name}>{t("Hello", "হ্যালো")} {customer?.first_name}</span>
      <ul className="grid grid-cols-2 gap-3 medium:grid-cols-4">
        {tiles.map((tile, i) => (
          <li key={tile.href + i}>
            <LocalizedClientLink href={tile.href} className={`block rounded-[24px] border-2 border-blk-ink ${tile.bg} p-4 transition-transform duration-300 hover:-translate-y-1 hover:-rotate-1 motion-safe:animate-kc-pop`} style={{ animationDelay: `${i * 70}ms` }}>
              <span className="kc-shout block text-[44px] leading-none">{tile.value}</span>
              <span className="text-[14px] font-bold">{tile.label}</span>
            </LocalizedClientLink>
          </li>
        ))}
      </ul>

      {completion < 100 && (
        <LocalizedClientLink href="/account/profile" className="flex items-center justify-between gap-3 rounded-[24px] border-2 border-dashed border-blk-ink/40 p-4 text-[16px] font-bold hover:border-blk-ink">
          <span className="inline-flex items-center gap-2"><Icon name="pencil" size={18} className="shrink-0" />{t("Add your name, email and address to check out faster", "নাম, ইমেইল ও ঠিকানা দিয়ে রাখুন, অর্ডার করা সহজ হবে")}</span>
          <span aria-hidden>→</span>
        </LocalizedClientLink>
      )}

      <section>
        <div className="mb-3 flex items-end justify-between">
          <h2 className="kc-shout text-[36px] leading-none">{t("Recent orders", "সাম্প্রতিক অর্ডার")}</h2>
          {list.length > 0 && <LocalizedClientLink href="/account/orders" className="text-[14px] font-bold underline underline-offset-4">{t("See all", "সব দেখুন")}</LocalizedClientLink>}
        </div>
        <ul className="grid gap-3" data-testid="orders-wrapper">
          {list.length ? (
            list.slice(0, 4).map((o, i) => <li key={o.id}><OrderRow order={o} index={i} t={t} /></li>)
          ) : (
            <li className="rounded-[24px] border-2 border-dashed border-blk-ink/30 p-8 text-center" data-testid="no-orders-message">
              <Icon name="bag" size={40} className="mx-auto" />
              <p className="text-[16px] font-black">{ordersFailed ? t("We could not load your orders. Please try again in a moment.", "আপনার অর্ডার আনা যায়নি। একটু পরে আবার চেষ্টা করুন।") : t("No orders yet", "এখনো কোনো অর্ডার নেই")}</p>
              <LocalizedClientLink href="/store" className="mt-4 inline-flex h-11 items-center rounded-full border-2 border-blk-ink bg-blk-ink px-5 font-bold text-white">{t("Start shopping", "কেনাকাটা শুরু করুন")}</LocalizedClientLink>
            </li>
          )}
        </ul>
      </section>

      <section className="grid grid-cols-2 gap-3 medium:grid-cols-4">
        <LocalizedClientLink href="/account/loyalty" className="rounded-[24px] border-2 border-blk-ink bg-blk-lime p-4 font-black transition-transform hover:-translate-y-0.5"><Icon name="gift" size={20} className="mb-1.5 block" />{t("Loyalty points", "লয়ালটি পয়েন্ট")}</LocalizedClientLink>
        <LocalizedClientLink href="/track" className="rounded-[24px] border-2 border-blk-ink bg-white p-4 font-black transition-transform hover:-translate-y-0.5"><Icon name="pin" size={20} className="mb-1.5 block" />{t("Track an order", "অর্ডার ট্র্যাক করুন")}</LocalizedClientLink>
        <LocalizedClientLink href="/bundles" className="rounded-[24px] border-2 border-blk-ink bg-blk-lime p-4 font-black transition-transform hover:-translate-y-0.5"><Icon name="gift" size={20} className="mb-1.5 block" />{t("Bundle offers", "বান্ডেল অফার")}</LocalizedClientLink>
        <LocalizedClientLink href="/store" className="col-span-2 rounded-[24px] border-2 border-blk-ink bg-white p-4 font-black transition-transform hover:-translate-y-0.5 medium:col-span-1"><Icon name="bag" size={20} className="mb-1.5 block" />{t("Shop all products", "সব পণ্য দেখুন")}</LocalizedClientLink>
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

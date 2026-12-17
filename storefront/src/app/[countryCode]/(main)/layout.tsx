import { Metadata } from "next"
import { Suspense } from "react"

import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { getPopups } from "@lib/data/kc"
import { itemCount } from "@lib/util/cart-groups"
import { getBaseURL } from "@lib/util/env"
import { LazyAddedToast, LazyNavProgress, LazyPhotoGuard, LazyPromoPopup, LazyPullToRefresh } from "@modules/layout/components/lazy"
import TabBar from "@modules/layout/components/app-shell/tab-bar"
import Attribution from "@modules/layout/components/attribution"
import FormValidity from "@modules/common/components/form-validity"
import FreeDeliveryScope from "@modules/common/components/free-delivery/scope"
import ShopDetailsScope from "@modules/common/components/shop-details/scope"
import MobileTopBar from "@modules/mobile/top-bar"
import CartMismatchBanner from "@modules/layout/components/cart-mismatch-banner"
import Footer from "@modules/layout/templates/footer"
import Nav from "@modules/layout/templates/nav"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

// The bag count, the "this bag belongs to someone else" notice and the promo popups need the cart, the customer and the popup list.
// They are small async pieces inside <Suspense> boundaries instead of three awaits at the top of the layout, so the page, the header
// and the footer stream to the browser at once instead of waiting for those backend calls (the count and popup fill in a moment later;
// the cart reads are shared with the page's own, so nothing is fetched twice in one request).
async function TopBarWithBag() {
  return <MobileTopBar bagCount={itemCount(await retrieveCart())} />
}

async function TabBarWithBag() {
  return <TabBar bagCount={itemCount(await retrieveCart())} />
}

async function MismatchNotice() {
  const [customer, cart] = await Promise.all([retrieveCustomer(), retrieveCart()])
  return customer && cart ? <CartMismatchBanner customer={customer} cart={cart} /> : null
}

async function Popups() {
  return <LazyPromoPopup popups={await getPopups()} />
}

export default function PageLayout(props: { children: React.ReactNode }) {
  return (
    <ShopDetailsScope>
    <FreeDeliveryScope>
      {/* phones get an app top bar per screen; the web header is desktop-only. Its menu reads the categories and their products, so it
          streams in; the placeholder has the header's height so the page does not jump when it arrives */}
      <div className="hidden small:contents">
        <Suspense fallback={<div aria-hidden className="h-[var(--kc-head)]" />}>
          <Nav />
        </Suspense>
      </div>
      <Suspense fallback={<MobileTopBar bagCount={0} />}>
        <TopBarWithBag />
      </Suspense>
      <Suspense fallback={null}>
        <MismatchNotice />
      </Suspense>
      {/* room for the phone tab bar */}
      <div className="pb-[calc(var(--kc-tab)+env(safe-area-inset-bottom))] small:pb-0">
        {props.children}
        <Footer />
      </div>
      <Suspense fallback={<TabBar bagCount={0} />}>
        <TabBarWithBag />
      </Suspense>
      <LazyPullToRefresh />
      <LazyPhotoGuard />
      <LazyNavProgress />
      <LazyAddedToast />
      <Suspense fallback={null}>
        <Popups />
      </Suspense>
      <Attribution />
      <FormValidity />
    </FreeDeliveryScope>
    </ShopDetailsScope>
  )
}

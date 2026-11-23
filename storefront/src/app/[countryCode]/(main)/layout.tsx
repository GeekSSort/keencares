import { Metadata } from "next"

import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { getPopups } from "@lib/data/kc"
import { itemCount } from "@lib/util/cart-groups"
import { getBaseURL } from "@lib/util/env"
import PullToRefresh from "@modules/layout/components/app-shell/pull-to-refresh"
import TabBar from "@modules/layout/components/app-shell/tab-bar"
import Attribution from "@modules/layout/components/attribution"
import FormValidity from "@modules/common/components/form-validity"
import PromoPopup from "@modules/layout/components/promo-popup"
import MobileTopBar from "@modules/mobile/top-bar"
import CartMismatchBanner from "@modules/layout/components/cart-mismatch-banner"
import Footer from "@modules/layout/templates/footer"
import Nav from "@modules/layout/templates/nav"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export default async function PageLayout(props: { children: React.ReactNode }) {
  const [customer, cart, popups] = await Promise.all([retrieveCustomer(), retrieveCart(), getPopups()])

  return (
    <>
      {/* phones get an app top bar per screen; the web header is desktop-only */}
      <div className="hidden small:contents">
        <Nav />
      </div>
      <MobileTopBar bagCount={itemCount(cart)} />
      {customer && cart && <CartMismatchBanner customer={customer} cart={cart} />}
      {/* room for the phone tab bar */}
      <div className="pb-[calc(var(--kc-tab)+env(safe-area-inset-bottom))] small:pb-0">
        {props.children}
        <Footer />
      </div>
      <TabBar bagCount={itemCount(cart)} />
      <PullToRefresh />
      <PromoPopup popups={popups} />
      <Attribution />
      <FormValidity />
    </>
  )
}

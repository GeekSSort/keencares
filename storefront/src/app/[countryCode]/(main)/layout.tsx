import { Metadata } from "next"

import { listCategories } from "@lib/data/categories"
import { retrieveCart } from "@lib/data/cart"
import { retrieveCustomer } from "@lib/data/customer"
import { itemCount } from "@lib/util/cart-groups"
import { getBaseURL } from "@lib/util/env"
import TabBar from "@modules/layout/components/app-shell/tab-bar"
import CartMismatchBanner from "@modules/layout/components/cart-mismatch-banner"
import Footer from "@modules/layout/templates/footer"
import Nav from "@modules/layout/templates/nav"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export default async function PageLayout(props: { children: React.ReactNode }) {
  const [customer, cart, categories] = await Promise.all([
    retrieveCustomer(),
    retrieveCart(),
    listCategories({ fields: "id,name,handle,rank,parent_category_id" })
      .then((c) => c.filter((x) => !x.parent_category_id).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)))
      .catch(() => []),
  ])

  return (
    <>
      <Nav />
      {customer && cart && <CartMismatchBanner customer={customer} cart={cart} />}
      {/* room for the phone tab bar */}
      <div className="pb-[calc(64px+env(safe-area-inset-bottom))] small:pb-0">
        {props.children}
        <Footer />
      </div>
      <TabBar categories={categories.map((c) => ({ name: c.name, handle: c.handle }))} bagCount={itemCount(cart)} />
    </>
  )
}

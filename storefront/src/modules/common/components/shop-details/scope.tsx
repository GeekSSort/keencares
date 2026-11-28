import { getShopDetails } from "@lib/data/kc"
import { ShopDetailsProvider } from "."

/** Reads the shop's details once (cached for a minute) and gives them to every client component inside. */
export default async function ShopDetailsScope({ children }: { children: React.ReactNode }) {
  return <ShopDetailsProvider shop={await getShopDetails()}>{children}</ShopDetailsProvider>
}

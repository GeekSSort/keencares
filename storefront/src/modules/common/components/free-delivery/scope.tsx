import { getFreeDeliveryOver } from "@lib/data/kc"
import { FreeDeliveryProvider } from "."

/** Reads the free-delivery amount once (cached for a minute, like the other shop settings) and gives it to everything inside. */
export default async function FreeDeliveryScope({ children }: { children: React.ReactNode }) {
  return <FreeDeliveryProvider over={await getFreeDeliveryOver()}>{children}</FreeDeliveryProvider>
}

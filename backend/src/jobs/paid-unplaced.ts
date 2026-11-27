import { MedusaContainer } from "@medusajs/framework/types"
import { placeOrder } from "../lib/checkout"
import { sweepPaidUnplaced } from "../lib/paid-unplaced"

/** Every 10 minutes: carts whose payment went through but whose order was not placed get another try (and the owner a reminder every 6 hours). Never throws. */
export default async function paidUnplaced(container: MedusaContainer) {
  try {
    const r = await sweepPaidUnplaced(container, (cartId) => placeOrder(container, cartId))
    if (r.marked) container.resolve("logger").info(`[paid-unplaced] ${r.marked} cart(s): ${r.placed} placed, ${r.still} still waiting`)
  } catch (e: any) {
    console.error(`[paid-unplaced] ${e.message}`)
  }
}

export const config = { name: "kc-paid-unplaced", schedule: "*/10 * * * *" }

import { MedusaContainer } from "@medusajs/framework/types"
import { dashboard } from "../lib/dashboard"
import { TG, tellOwner } from "../lib/telegram"

/** Every morning at 9 in Dhaka: yesterday's sales and what is waiting, to the owner's Telegram. */
export default async function ownerMorning(container: MedusaContainer) {
  if (!process.env.TELEGRAM_BOT_TOKEN) return // nobody to tell: skip the dashboard read
  const d = await dashboard(container)
  await tellOwner(TG.morning({
    yesterday: d.yesterday,
    to_confirm: d.waiting.to_confirm, to_ship: d.waiting.to_ship, tickets: d.support.open,
    out: d.attention.out_count, expired: d.attention.expired_count, expiring: d.attention.expiring_count,
    cod_due: d.money.cod_due.total, customer_due: d.money.customer_due.total, supplier_due: d.money.supplier_due,
  }))
}

export const config = { name: "kc-owner-morning", schedule: "0 3 * * *" }

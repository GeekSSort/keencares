import type { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { taka } from "./taka"

/**
 * The bell in the admin's top bar (Medusa's notification list, channel "feed"). Medusa writes only export
 * downloads there; the shop adds the things staff should see on the screen too: a new website order, a support
 * ticket, money taken with no order. `to: ""` shows it to every signed-in login. The bell shows a title and a
 * line and has no links, so the line names what to look for (the order number, the ticket number).
 * Never throws: it runs inside an order flow.
 */
export async function tellAdmins(container: MedusaContainer, note: { title: string; description: string }): Promise<void> {
  try {
    await container.resolve(Modules.NOTIFICATION).createNotifications({ to: "", channel: "feed", template: "admin-ui", data: note })
  } catch (e: any) {
    console.error(`[admin-feed] ${note.title}: ${e.message}`)
  }
}

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`

/** The words of each bell line (plain functions, `admin-feed.unit.spec.ts`). */
export const FEED = {
  order: (o: { no: number | string; total: number; cod: boolean; name: string; place: string; items: number }) => ({
    title: `New order #${o.no}`,
    description: [taka(o.total), o.cod ? "Cash on delivery" : "Paid online", [o.name, o.place].filter(Boolean).join(", "), plural(o.items, "item")]
      .filter(Boolean).join(" · ") + ". Confirm it on the Order desk.",
  }),
  ticket: (t: { number: string; name: string; topic: string; message: string }) => ({
    title: `Support ticket ${t.number}`,
    description: `${t.topic} · ${t.name}: “${t.message.replace(/\s+/g, " ").trim().slice(0, 120)}${t.message.length > 120 ? "…" : ""}”`,
  }),
  paidNoOrder: (p: { gateway: string; amount: number; ref: string }) => ({
    title: `Paid, but no order (${p.gateway})`,
    description: `${taka(p.amount)} was taken and the order was not placed (payment ${p.ref}). The shop keeps trying; if it does not clear, place it by hand or refund.`,
  }),
}

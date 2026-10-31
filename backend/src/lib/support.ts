import { MedusaContainer } from "@medusajs/framework/types"
import crypto from "crypto"
import { env } from "./urls"
import { kc } from "./kc-service"

export const REPLY_HOURS = 72
export const TOPICS: Record<string, string> = {
  order: "My order", delivery: "Delivery", product: "A product", refund: "Return / refund", other: "Something else",
}

/** KC-T + yymmdd + 4 hex chars, e.g. KC-T261001-7F3A */
export function ticketNumber(d = new Date()) {
  const ymd = d.toISOString().slice(2, 10).replace(/-/g, "")
  return `KC-T${ymd}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`
}

export async function createTicket(container: MedusaContainer, input: Record<string, any>) {
  const service = kc(container)
  for (let i = 0; i < 4; i++) {
    const number = ticketNumber()
    const clash = await service.listSupportTickets({ number }, { take: 1 })
    if (clash.length) continue
    return service.createSupportTickets({ ...input, number, due_at: new Date(Date.now() + REPLY_HOURS * 3600_000) } as any)
  }
  throw new Error("Could not allocate a ticket number")
}

export const shopInbox = () => env("SUPPORT_EMAIL", env("STORE_EMAIL", ""))

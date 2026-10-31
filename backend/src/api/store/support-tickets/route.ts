import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { SMS } from "../../../lib/sms-texts"
import { normalizeBdPhone } from "../../../lib/phone"
import { sendEmail, ticketCustomerEmail, ticketStaffEmail } from "../../../lib/emails"
import { sendSms } from "../../../lib/sms"
import { TG, tellOwner } from "../../../lib/telegram"
import { createTicket, REPLY_HOURS, shopInbox, TOPICS } from "../../../lib/support"
import { TicketBodyType } from "./validators"

/** Contact form → support ticket. SMS with the ticket number to the customer, e-mail to the shop. */
export async function POST(req: MedusaRequest<TicketBodyType>, res: MedusaResponse) {
  const b = req.validatedBody
  if (b.website) return res.json({ number: "KC-T000000-0000", reply_hours: REPLY_HOURS }) // honeypot hit: pretend it worked
  const phone = normalizeBdPhone(b.phone)
  if (!phone) return res.status(400).json({ message: "Please enter a valid Bangladeshi mobile number" })

  const ticket: any = await createTicket(req.scope, {
    name: b.name,
    phone,
    email: b.email || null,
    order_number: b.order_number?.replace(/^#/, "").trim() || null,
    topic: b.topic,
    message: b.message,
  })
  const t = { ...ticket, topicLabel: TOPICS[ticket.topic] || ticket.topic, reply_hours: REPLY_HOURS }

  await sendSms(req.scope, phone, SMS.ticket(ticket.number), "support-ticket")
  await sendEmail(req.scope, shopInbox(), ticketStaffEmail(t), "support-ticket-staff")
  if (ticket.email) await sendEmail(req.scope, ticket.email, ticketCustomerEmail(t), "support-ticket")
  await tellOwner(TG.ticket({ number: ticket.number, name: ticket.name, phone, topic: t.topicLabel, message: ticket.message }))

  req.scope.resolve(ContainerRegistrationKeys.LOGGER).info(`[kc] support ticket ${ticket.number} from ${phone}`)
  res.json({ number: ticket.number, reply_hours: REPLY_HOURS })
}

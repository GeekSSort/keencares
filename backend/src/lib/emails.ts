import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { escapeHtml as e } from "./barcode"
import { countryPath, env, storefrontUrl } from "./urls"
import { taka } from "./taka"
import { getOrder, isCod, KcOrder } from "./orders"
import { courierLabel } from "./courier-settings"

/* ------------------------------------------------------------------ *
 *  KeenCares e-mails. Table layout + inline styles so they look right
 *  in Gmail, Outlook and phone mail apps. 600px wide, Arial.
 * ------------------------------------------------------------------ */

const C = { green: "#009245", ink: "#10201A", lime: "#D4F53C", sky: "#8FD3FF", rose: "#FF7EB0", sun: "#FFC93C", paper: "#F3F6F1", muted: "#5B6B62" }
const FONT = "Arial, Helvetica, sans-serif"
const shop = () => storefrontUrl()
const link = (path: string) => `${shop()}/${countryPath()}${path}`

export const hasRealEmail = (email?: string | null) => !!email && /@/.test(email) && !email.endsWith("@phone.invalid")

function button(label: string, href: string, bg = C.green, fg = "#FFFFFF") {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto"><tr><td bgcolor="${bg}" style="border:2px solid ${C.ink};border-radius:999px;box-shadow:3px 3px 0 ${C.ink}">
  <a href="${href}" style="display:inline-block;padding:14px 30px;font-family:${FONT};font-size:16px;font-weight:bold;color:${fg};text-decoration:none;border-radius:999px">${e(label)}</a></td></tr></table>`
}

function layout(o: { preheader: string; heroBg: string; heroFg?: string; kicker: string; title: string; intro: string; body: string }) {
  const phone = env("STORE_PHONE", env("SUPPORT_PHONE", ""))
  const wa = env("WHATSAPP_NUMBER", "")
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><title>${e(o.title)}</title>
<style>@media (max-width:620px){.w{width:100%!important}.p{padding-left:20px!important;padding-right:20px!important}.h1{font-size:32px!important}}</style></head>
<body style="margin:0;padding:0;background:${C.paper}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${e(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.paper}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" class="w" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px">
  <tr><td style="font-size:0;line-height:0;height:8px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td height="8" width="60%" bgcolor="${C.green}" style="border-radius:8px 0 0 0"></td><td width="20%" bgcolor="${C.lime}"></td><td width="10%" bgcolor="${C.sky}"></td><td width="10%" bgcolor="${C.rose}" style="border-radius:0 8px 0 0"></td>
    </tr></table></td></tr>
  <tr><td bgcolor="#FFFFFF" class="p" style="padding:22px 36px;border-left:2px solid ${C.ink};border-right:2px solid ${C.ink}">
    <a href="${link("")}"><img src="${shop()}/keencares-logo-email.png" width="170" height="48" alt="KeenCares" style="display:block;border:0"></a></td></tr>
  <tr><td bgcolor="${o.heroBg}" class="p" style="padding:34px 36px;border:2px solid ${C.ink};color:${o.heroFg || C.ink};font-family:${FONT}">
    <div style="font-size:12px;font-weight:bold;letter-spacing:2px;text-transform:uppercase;opacity:.85">${e(o.kicker)}</div>
    <div class="h1" style="font-size:40px;line-height:1.05;font-weight:900;margin:8px 0 12px">${e(o.title)}</div>
    <div style="font-size:16px;line-height:1.5">${o.intro}</div></td></tr>
  <tr><td bgcolor="#FFFFFF" class="p" style="padding:28px 36px;border:2px solid ${C.ink};border-top:0;font-family:${FONT};color:${C.ink};font-size:15px;line-height:1.5">${o.body}</td></tr>
  <tr><td class="p" style="padding:22px 36px;font-family:${FONT};font-size:12px;line-height:1.6;color:${C.muted};text-align:center">
    <div style="font-weight:bold;color:${C.ink}">100% original products · Cash on delivery all over Bangladesh</div>
    ${phone ? `Call ${e(phone)} · ` : ""}${wa ? `<a href="https://wa.me/${e(wa)}" style="color:${C.green}">WhatsApp us</a> · ` : ""}<a href="${link("/track")}" style="color:${C.green}">Track your order</a>
    <div style="margin-top:8px">${e(env("STORE_NAME", "KeenCares"))} · ${e(env("STORE_ADDRESS", "Dhaka, Bangladesh"))}</div>
  </td></tr>
</table></td></tr></table></body></html>`
}

function itemsTable(o: KcOrder) {
  const rows = (o.items || [])
    .map((i: any) => `<tr>
      <td width="64" style="padding:10px 0;border-bottom:1px dashed #D6DFD9">${i.thumbnail ? `<img src="${e(i.thumbnail)}" width="56" height="56" alt="" style="display:block;border:2px solid ${C.ink};border-radius:14px;background:#EAF5EE;object-fit:contain">` : ""}</td>
      <td style="padding:10px 12px;border-bottom:1px dashed #D6DFD9;font-family:${FONT};font-size:14px;font-weight:bold">${e(i.product_title || i.title)}${i.metadata?.kc_bundle_title ? `<br><span style="display:inline-block;margin-top:3px;padding:1px 8px;border-radius:99px;background:${C.lime};font-size:11px">Bundle: ${e(i.metadata.kc_bundle_title)}</span>` : ""}</td>
      <td align="right" style="padding:10px 0;border-bottom:1px dashed #D6DFD9;font-family:${FONT};font-size:14px;white-space:nowrap">${i.quantity} × <b>${taka(i.unit_price)}</b></td></tr>`)
    .join("")
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}</table>`
}

function totals(o: KcOrder) {
  const row = (l: string, v: string, strong = false) =>
    `<tr><td style="padding:4px 0;font-family:${FONT};font-size:${strong ? 18 : 14}px;${strong ? "font-weight:900" : `color:${C.muted}`}">${l}</td><td align="right" style="padding:4px 0;font-family:${FONT};font-size:${strong ? 22 : 14}px;font-weight:${strong ? 900 : "bold"}">${v}</td></tr>`
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:12px">
    ${row("Items", taka(o.item_subtotal ?? o.subtotal))}
    ${Number(o.discount_total) ? row("Discount", "−" + taka(o.discount_total)) : ""}
    ${row("Delivery", Number(o.shipping_total) ? taka(o.shipping_total) : "Free")}
    <tr><td colspan="2" style="border-top:2px solid ${C.ink};padding-top:6px"></td></tr>
    ${row(isCod(o) ? "Pay on delivery" : "Paid", taka(o.total), true)}</table>`
}

function addressBlock(o: KcOrder) {
  const a = o.shipping_address || {}
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px"><tr>
    <td bgcolor="${C.paper}" style="padding:16px 18px;border-radius:16px;font-family:${FONT};font-size:14px;line-height:1.5">
      <b>Delivering to</b><br>${e([a.first_name, a.last_name].filter(Boolean).join(" "))} · ${e(a.phone)}<br>
      <span style="color:${C.muted}">${e([a.address_1, a.address_2, a.city].filter(Boolean).join(", "))}</span></td></tr></table>`
}

/* ---------------- templates ---------------- */

export function orderPlacedEmail(o: KcOrder) {
  const name = o.shipping_address?.first_name || "there"
  const cod = isCod(o)
  return {
    subject: `Order #${o.display_id} received — thank you, ${name}!`,
    html: layout({
      preheader: `We've got your order #${o.display_id} (${taka(o.total)}).`,
      heroBg: C.green, heroFg: "#FFFFFF", kicker: `Order #${o.display_id}`, title: `Thank you, ${name}!`,
      intro: cod
        ? "Your order is in. We'll confirm it with a quick SMS or call, then pack it straight away."
        : "Your payment went through and we're packing your order now.",
      body: `${itemsTable(o)}${totals(o)}${addressBlock(o)}
        <div style="height:26px"></div>${button("Track my order", link("/track"))}
        <p style="text-align:center;margin:14px 0 0"><a href="${link(`/order/${o.id}/invoice`)}" style="color:${C.green};font-weight:bold">Download invoice</a></p>`,
    }),
  }
}

export function orderShippedEmail(o: KcOrder) {
  const c = o.metadata?.kc_courier || {}
  const courier = courierLabel(c.name)
  const shown = e(courier)
  return {
    subject: `Your KeenCares order #${o.display_id} is on the way 🚚`,
    html: layout({
      preheader: `${shown} tracking: ${c.tracking_code || ""}`,
      heroBg: C.sky, kicker: `Order #${o.display_id}`, title: "It's on the way!",
      intro: `We've handed your parcel to <b>${shown}</b>. ${isCod(o) ? `Please keep <b>${taka(o.total)}</b> ready for the rider.` : "It's already paid — nothing to pay the rider."}`,
      body: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${C.lime}" style="padding:18px;border:2px solid ${C.ink};border-radius:16px;font-family:${FONT};text-align:center">
          <div style="font-size:12px;font-weight:bold;letter-spacing:2px;text-transform:uppercase">${shown} tracking number</div>
          <div style="font-size:26px;font-weight:900;letter-spacing:1px;margin-top:4px">${e(c.tracking_code || "—")}</div></td></tr></table>
        <div style="height:22px"></div>${c.tracking_url ? button("Track with " + shown, c.tracking_url, C.ink) : ""}
        <div style="height:22px"></div>${itemsTable(o)}${addressBlock(o)}`,
    }),
  }
}

export function orderDeliveredEmail(o: KcOrder) {
  const name = o.shipping_address?.first_name || "there"
  const reviewLinks = (o.items || [])
    .slice(0, 4)
    .map((i: any) => `<tr><td style="padding:8px 0;font-family:${FONT};font-size:14px;font-weight:bold">${e(i.product_title || i.title)}</td>
      <td align="right" style="padding:8px 0"><a href="${link(`/products/${i.product_handle}#reviews`)}" style="font-family:${FONT};font-size:13px;font-weight:bold;color:${C.ink};background:${C.sun};border:2px solid ${C.ink};border-radius:99px;padding:6px 12px;text-decoration:none">★ Review</a></td></tr>`)
    .join("")
  return {
    subject: `Delivered! How was your KeenCares order, ${name}?`,
    html: layout({
      preheader: "Your order has arrived. Tell others what you think.",
      heroBg: C.lime, kicker: `Order #${o.display_id} · delivered`, title: "Enjoy! 🎉",
      intro: "Your order has been delivered. A quick review (with a photo if you can) helps other shoppers a lot.",
      body: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${reviewLinks}</table>
        <div style="height:24px"></div>${button("Shop again", link("/store"))}`,
    }),
  }
}

export function welcomeEmail(c: { first_name?: string | null }) {
  const name = c.first_name || "there"
  const perk = (t: string, bg: string) => `<td width="33%" style="padding:4px"><div style="background:${bg};border:2px solid ${C.ink};border-radius:16px;padding:14px;font-family:${FONT};font-size:14px;font-weight:bold;text-align:center">${t}</div></td>`
  return {
    subject: `Welcome to KeenCares, ${name} 💚`,
    html: layout({
      preheader: "Original supplements, healthcare and beauty — delivered with cash on delivery.",
      heroBg: C.green, heroFg: "#FFFFFF", kicker: "Welcome", title: `Hi ${name}, you're in!`,
      intro: "Your KeenCares account is ready. Here's what you get:",
      body: `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        ${perk("📦 Live order tracking", C.lime)}${perk("🔁 Re-order in a tap", C.sky)}${perk("🎁 Member offers", C.rose)}</tr></table>
        <div style="height:26px"></div>${button("Start shopping", link("/store"))}
        <p style="text-align:center;margin:14px 0 0"><a href="${link("/bundles")}" style="color:${C.green};font-weight:bold">See bundle offers</a></p>`,
    }),
  }
}

/* ---------------- sending ---------------- */

export async function sendEmail(container: MedusaContainer, to: string | null | undefined, mail: { subject: string; html: string }, template: string) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER)
  if (!hasRealEmail(to)) return false
  try {
    await container.resolve(Modules.NOTIFICATION).createNotifications({ to: to!, channel: "email", template, data: mail })
    return true
  } catch (err: any) {
    logger.error(`[email] ${template} to ${to} failed: ${err.message}`)
    return false
  }
}

export async function emailOrder(container: MedusaContainer, orderId: string, kind: "placed" | "shipped" | "delivered") {
  const o = await getOrder(container, orderId)
  if (!o) return false
  const mail = kind === "placed" ? orderPlacedEmail(o) : kind === "shipped" ? orderShippedEmail(o) : orderDeliveredEmail(o)
  return sendEmail(container, o.email, mail, `order-${kind}`)
}

// ---- support tickets ----
type Ticket = { number: string; name: string; phone: string; email?: string | null; order_number?: string | null; topic: string; topicLabel: string; message: string; reply_hours: number }

const ticketBox = (t: Ticket) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
  <tr><td style="padding:0 0 10px;font-size:14px"><b>Topic:</b> ${e(t.topicLabel)}${t.order_number ? ` · <b>Order:</b> #${e(t.order_number)}` : ""}</td></tr>
  <tr><td bgcolor="${C.paper}" style="padding:14px 16px;border-radius:14px;font-size:15px;white-space:pre-wrap">${e(t.message)}</td></tr></table>`

/** To the shop inbox when someone uses the contact form. */
export const ticketStaffEmail = (t: Ticket) => ({
  subject: `New message ${t.number} — ${t.topicLabel}${t.order_number ? ` (order #${t.order_number})` : ""}`,
  html: layout({
    preheader: `${t.name} · ${t.phone}: ${t.message.slice(0, 80)}`,
    heroBg: C.sky, kicker: `Support · ${t.number}`, title: `Message from ${t.name}`,
    intro: `${e(t.phone)}${t.email ? ` · ${e(t.email)}` : ""}<br>Please reply within <b>${t.reply_hours} hours</b>.`,
    body: ticketBox(t) + `<p style="margin:18px 0 0;color:${C.muted};font-size:13px">Open <b>Support</b> in the admin to add a note and mark it resolved.</p>`,
  }),
})

/** Receipt to the customer, when they left an e-mail address. */
export const ticketCustomerEmail = (t: Ticket) => ({
  subject: `We got your message — ${t.number}`,
  html: layout({
    preheader: `Your ticket number is ${t.number}. We reply within ${t.reply_hours} hours.`,
    heroBg: C.lime, kicker: `Ticket ${t.number}`, title: "We got your message",
    intro: `Hi ${e(t.name.split(" ")[0])}, thanks for writing to us. A real person will reply within <b>${t.reply_hours} hours</b> — usually much sooner, by phone or SMS on ${e(t.phone)}.`,
    body: ticketBox(t) + `<p style="margin:18px 0 0;font-size:14px">Keep this number handy: <b>${e(t.number)}</b>.</p>`,
  }),
})

import { taka } from "./taka"

/**
 * Messages to the owner on Telegram. The owner has no app of his own, so this is where the shop tells him what
 * happened: a new website order, a support ticket, the day's closing, and a summary each morning.
 *
 *   TELEGRAM_BOT_TOKEN  the bot's token from @BotFather
 *   TELEGRAM_CHAT_ID    who gets the messages: the owner's chat with the bot (`yarn telegram-chat` prints it after
 *                       he presses Start). Several people: ids separated by commas.
 *
 * The bot only ever writes to those chats and answers nobody, so a stranger who finds it learns nothing.
 * Without both settings the text is logged as [telegram:dev]. Never throws: a failed message must not break a sale.
 */
// ponytail: the chat id is typed into .env by whoever sets the server up. If owners ever need to connect
// themselves, add a link code on Settings > Store and read it from getUpdates.

/** `text` is Telegram's small HTML (b, blockquote); the texts in TG escape what customers typed. */
/** The message without its <b>/<i> tags, for the log: removed until none are left, stray brackets too. */
function plain(html: string): string {
  let out = html
  for (let prev = ""; prev !== out; ) { prev = out; out = out.replace(/<[^<>]*>/g, "") }
  return out.replace(/[<>]/g, "")
}

export async function tellOwner(text: string): Promise<boolean> {
  const token = process.env.TELEGRAM_BOT_TOKEN
  const chats = (process.env.TELEGRAM_CHAT_ID || "").split(",").map((s) => s.trim()).filter(Boolean)
  if (!token || !chats.length) {
    console.log(`[telegram:dev] ${plain(text).replace(/\n+/g, " | ")}`)
    return false
  }
  let sent = false
  for (const chat_id of chats) {
    try {
      const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id, text, parse_mode: "HTML", link_preview_options: { is_disabled: true } }),
        signal: AbortSignal.timeout(8000),
      })
      if (r.ok) sent = true
      else console.error(`[telegram] to ${chat_id} failed: ${r.status} ${(await r.text()).slice(0, 200)}`)
    } catch (e: any) {
      // the error text never includes the address, which carries the token
      console.error(`[telegram] to ${chat_id} failed: ${e.name || "error"}`)
    }
  }
  return sent
}

/** Customers type names and messages; in HTML mode these three characters would break the message. */
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
const b = (s: unknown) => `<b>${esc(s)}</b>`
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const list = (title: string, lines: (string | false | 0)[]) => {
  const shown = lines.filter(Boolean)
  return shown.length ? `\n${b(title)}\n${shown.map((l) => `•  ${l}`).join("\n")}` : ""
}

/**
 * The texts, as plain functions so they can be checked without a network. Each starts with one symbol for its
 * kind, so the owner can tell them apart in the chat list, and puts the figure that matters in bold.
 */
export const TG = {
  // the gateway took money twice for one bag (two tabs paid at once): the extra one needs a refund
  doublePayment: (p: { gateway: string; cart: string; amount: number; times: number; refs: string[] }): string =>
    [
      `⚠️ ${b("Paid twice")}  ·  ${esc(p.gateway)}`,
      `${b(taka(p.amount))} was paid ${p.times} times for one order. Refund the extra ${p.times === 2 ? "payment" : "payments"}.`,
      `Bag ${esc(p.cart)}  ·  ${esc(p.refs.join(", "))}`,
    ].join("\n"),

  // the gateway took the customer's money but the order was not placed: the owner must act (the job tries again every 10 minutes)
  paidNoOrder: (p: { gateway: string; cart: string; amount: number; ref: string; error: string }): string =>
    [
      `🚨 ${b("Paid, but no order")}  ·  ${esc(p.gateway)}`,
      `${b(taka(p.amount))} was taken and the order was not placed. The shop keeps trying; if this does not clear, place it by hand or refund.`,
      `Bag ${esc(p.cart)}  ·  payment ${esc(p.ref)}`,
      `Why: ${esc(p.error)}`,
    ].join("\n"),

  // a paid-but-unplaced bag was placed by the retry
  paidRecovered: (p: { cart: string; order: string; gateway: string; amount: number }): string =>
    [`✅ ${b("Paid order placed")}  ·  ${esc(p.gateway)}`, `${b(taka(p.amount))}  ·  bag ${esc(p.cart)} became order ${esc(p.order)}.`].join("\n"),

  // the gateway charged a different amount from what was asked
  paymentMismatch: (p: { gateway: string; cart: string; asked: number; charged: number; ref: string }): string =>
    [
      `⚠️ ${b("Wrong amount charged")}  ·  ${esc(p.gateway)}`,
      `Asked ${b(taka(p.asked))}, charged ${b(taka(p.charged))}. Check the order and refund or collect the difference.`,
      `Bag ${esc(p.cart)}  ·  payment ${esc(p.ref)}`,
    ].join("\n"),

  // the courier answered for none of the parcels on the way: its key may be wrong or it may be down, and no status will move until that is fixed
  courierSyncDown: (p: { tried: number; failed: number }): string =>
    [
      `⚠️ ${b("Courier status check is failing")}`,
      `The courier did not answer for ${b(`${p.failed} of ${p.tried}`)} parcels on the way. Delivered orders will not be marked until this works.`,
      `Check the courier key and balance on admin Courier settings.`,
    ].join("\n"),

  // a sale made at the counter while the internet was down could not be booked: the goods and the money have changed hands, but no order exists
  offlineRejected: (p: { receipt: string; payable: number; reason: string }): string =>
    [
      `🚨 ${b("Offline sale not booked")}`,
      `Receipt ${b(p.receipt)} (${b(taka(p.payable))}) could not be recorded: ${esc(p.reason)}`,
      `The goods and the money have changed hands. Ring it up by hand and clear it from the counter PC's offline list.`,
    ].join("\n"),

  // an offline sale carried a discount above what the cashier who sent it may give
  offlineOverCap: (p: { receipt: string; order?: number | string; note: string }): string =>
    [`⚠️ ${b("Offline sale: discount above the limit")}`, `Receipt ${b(p.receipt)}${p.order ? ` (order KC-${esc(p.order)})` : ""}. ${esc(p.note)}`].join("\n"),

  // the server's disk is nearly full: Postgres stops writing when it is, and the shop with it
  diskLow: (p: { freeGb: number; totalGb: number }): string =>
    [
      `⚠️ ${b("Server disk almost full")}`,
      `${b(`${p.freeGb} GB`)} free of ${p.totalGb} GB. When it fills, the database stops writing and the shop stops.`,
      `Free space now: old backups in /var/backups/keencares, unused Docker images (docker image prune), uploads.`,
    ].join("\n"),

  // the day's SMS cap was reached: no more texts go out today, so order/refill messages are silently dropped until midnight
  smsCapHit: (cap: number): string =>
    [
      `⚠️ ${b("SMS limit reached")}`,
      `${b(String(cap))} messages have gone out today — no more SMS will be sent until midnight (Dhaka).`,
      `If this is unexpected, something may be sending in a loop. Raise SMS_DAILY_CAP only if the number is genuine.`,
    ].join("\n"),

  order: (o: { no: number | string; total: number; cod: boolean; name: string; place: string; items: number }): string =>
    [
      `🛒 ${b(`New order #${o.no}`)}`,
      `${b(taka(o.total))}  ·  ${o.cod ? "Cash on delivery" : "Paid online"}`,
      "",
      `${esc(o.name)}${o.place ? `, ${esc(o.place)}` : ""}`,
      plural(o.items, "item"),
    ].join("\n"),

  // something broke for a visitor: the backend answered with a 5xx, or a page in the browser hit its error screen. Never includes who it was.
  error: (e: { kind: "server" | "page"; where: string; detail?: string; count?: number }): string =>
    [
      `🚨 ${b(e.kind === "server" ? "Server error" : "A page broke")}${e.count && e.count > 1 ? `  ×${e.count}` : ""}`,
      esc(e.where),
      ...(e.detail ? [`<blockquote>${esc(e.detail.slice(0, 200))}</blockquote>`] : []),
    ].join("\n"),

  ticket: (t: { number: string; name: string; phone: string; topic: string; message: string }): string =>
    [
      `💬 ${b("Support ticket")}  ${esc(t.number)}`,
      `${esc(t.topic)}  ·  ${esc(t.name)}  ·  ${esc(t.phone)}`,
      `<blockquote>${esc(t.message.slice(0, 300))}</blockquote>`,
    ].join("\n"),

  // the Redis memory cap is nearly full: at 100% it refuses new jobs and events
  redisFull: (p: { usedMb: number; maxMb: number }): string =>
    [
      `⚠️ ${b("Redis is filling up")}`,
      `${b(`${p.usedMb} MB`)} of ${p.maxMb} MB used (${Math.round((p.usedMb / p.maxMb) * 100)}%). At 100% it refuses new jobs and events, so orders could fail.`,
      `Raise the memory cap in docker-compose (redis --maxmemory) or ask your developer.`,
    ].join("\n"),

  dayClosed: (d: { sales: number; orders: number; profit: number; diff: number }): string =>
    [
      `🔒 ${b("Day closed")}`,
      "",
      `Sales:   ${b(taka(d.sales))}  (${plural(d.orders, "order")})`,
      `Profit:  ${b(taka(d.profit))}`,
      `Cash:    ${d.diff === 0 ? "✅ matched" : `⚠️ ${b(`${taka(Math.abs(d.diff))} ${d.diff < 0 ? "short" : "over"}`)}`}`,
    ].join("\n"),

  /** The morning summary: yesterday in one line, then only the things that need doing. */
  morning: (d: {
    yesterday: { total: number; orders: number }
    to_confirm: number; to_ship: number; tickets: number
    out: number; expired: number; expiring: number
    cod_due: number; customer_due: number; supplier_due: number
  }): string => {
    const todo = list("To do", [
      d.to_confirm && `${plural(d.to_confirm, "order")} to confirm`,
      d.to_ship && `${plural(d.to_ship, "order")} to send`,
      d.tickets && `${plural(d.tickets, "open ticket")}`,
      d.out && `${plural(d.out, "product")} out of stock`,
      d.expired && `${plural(d.expired, "product")} expired`,
      d.expiring && `${plural(d.expiring, "product")} expiring soon`,
    ])
    const money = list("Money", [
      d.cod_due > 0 && `Cash on delivery to come:  ${b(taka(d.cod_due))}`,
      d.customer_due > 0 && `Customers owe you:  ${b(taka(d.customer_due))}`,
      d.supplier_due > 0 && `You owe suppliers:  ${b(taka(d.supplier_due))}`,
    ])
    return [
      `☀️ ${b("Good morning")}`,
      `Yesterday:  ${b(taka(d.yesterday.total))}  from ${plural(d.yesterday.orders, "order")}`,
      todo || "\nNothing is waiting.",
      money,
    ].filter(Boolean).join("\n")
  },
}

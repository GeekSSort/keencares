import { tellOwner } from "../lib/telegram"

/**
 * Finds out who to send the owner's Telegram messages to.
 *   1. The owner opens the bot in Telegram and presses Start.
 *   2. yarn telegram-chat        prints everyone who has written to the bot, with their chat id
 *   3. Put the owner's id in .env as TELEGRAM_CHAT_ID, restart, and run this again: it sends a test message.
 */
export default async function telegramChat() {
  const token = process.env.TELEGRAM_BOT_TOKEN
  if (!token) return console.log("Set TELEGRAM_BOT_TOKEN in .env first (the token @BotFather gave you).")
  const r = await fetch(`https://api.telegram.org/bot${token}/getUpdates`, { signal: AbortSignal.timeout(10000) })
  const body: any = await r.json().catch(() => ({}))
  if (!body.ok) return console.log(`Telegram refused the token (${r.status}). Check TELEGRAM_BOT_TOKEN.`)
  const chats = new Map<number, string>()
  for (const u of body.result || []) {
    const c = (u.message || u.edited_message || u.my_chat_member)?.chat
    if (c) chats.set(c.id, [c.first_name, c.last_name, c.title, c.username && `@${c.username}`].filter(Boolean).join(" "))
  }
  if (!chats.size) console.log("Nobody has written to the bot yet. Open it in Telegram, press Start, then run this again.")
  for (const [id, who] of chats) console.log(`${id}   ${who}`)
  if (process.env.TELEGRAM_CHAT_ID) {
    const ok = await tellOwner("KeenCares is connected. Shop updates will arrive here.")
    console.log(ok ? `Test message sent to ${process.env.TELEGRAM_CHAT_ID}.` : "The test message did not go through. Check TELEGRAM_CHAT_ID.")
  } else if (chats.size) console.log("Put the owner's number from the list above in .env as TELEGRAM_CHAT_ID.")
}

/**
 * What a production server's environment says about itself, in plain words. The shop never refuses to start over these (SMS is deliberately
 * off, and staging keeps its keys empty on purpose); it says so loudly at boot, so "nobody is told" and "the sandbox is on" stop being silent.
 * Pure, so it is unit-tested; `loaders/config-check.ts` prints the result.
 */
import { readFlag } from "./flags"

export function configProblems(env: Record<string, string | undefined>): string[] {
  const out: string[] = []
  const set = (k: string) => !!(env[k] || "").trim()
  if (!set("SMTP_HOST")) out.push("E-mail is not set up (SMTP_HOST is empty): customers get no order e-mails and the shop only logs them. Customers sign in by e-mail, so this is the shop's main way to reach them.")
  if (!set("TELEGRAM_BOT_TOKEN") || !set("TELEGRAM_CHAT_ID")) out.push("Owner alerts are off (TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is empty): a payment taken without an order, a double payment or a broken courier would only be written to the log.")
  for (const [name, keys, live] of [
    ["SSLCommerz", ["SSLCOMMERZ_STORE_ID"], "SSLCOMMERZ_LIVE"],
    ["bKash", ["BKASH_APP_KEY"], "BKASH_LIVE"],
  ] as const) {
    if (keys.some(set) && !readFlag(env[live]).value) out.push(`${name} has keys but ${live} is not true, so it talks to the sandbox: online payments will not take real money.`)
    const raw = env[live]
    if (set(live) && !readFlag(raw).recognised) out.push(`${live}="${raw}" is not true or false and is treated as false.`)
  }
  return out
}

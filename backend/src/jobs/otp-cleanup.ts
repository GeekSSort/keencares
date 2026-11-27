import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/**
 * Daily: removes SMS-code rows older than 7 days. They are only useful for the 5 minutes a code lives (plus the attempt count), and the table
 * grows with every request for a code, including from anyone typing numbers into the form. Our own table, so plain SQL. Never throws.
 */
export default async function otpCleanup(container: MedusaContainer) {
  try {
    const pg = container.resolve(ContainerRegistrationKeys.PG_CONNECTION)
    const r = await pg.raw(`delete from kc_otp_code where created_at < now() - interval '7 days'`)
    const n = (r as any)?.rowCount ?? 0
    if (n) container.resolve("logger").info(`[otp-cleanup] removed ${n} old code(s)`)
  } catch (e) {
    console.log(`[otp-cleanup] ${(e as Error).message}`)
  }
}

export const config = { name: "kc-otp-cleanup", schedule: "30 21 * * *" }

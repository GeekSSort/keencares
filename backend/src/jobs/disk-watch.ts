import { MedusaContainer } from "@medusajs/framework/types"
import { statfsSync } from "node:fs"
import { diskShouldAlert } from "../lib/disk-watch"
import { TG, tellOwner } from "../lib/telegram"

let lastAlertAt: number | null = null

/** Every 30 minutes: how much of the server's disk is free. Under 15% the owner gets one Telegram message (then at most one every 6 hours). Never throws. */
export default async function diskWatch(_container: MedusaContainer) {
  try {
    const s = statfsSync(process.cwd())
    const totalBytes = Number(s.blocks) * Number(s.bsize)
    const freeBytes = Number(s.bavail) * Number(s.bsize)
    if (diskShouldAlert({ totalBytes, freeBytes }, lastAlertAt, Date.now())) {
      lastAlertAt = Date.now()
      await tellOwner(TG.diskLow({ freeGb: Math.round((freeBytes / 1e9) * 10) / 10, totalGb: Math.round(totalBytes / 1e9) }))
    }
  } catch (e) {
    console.log(`[disk-watch] could not read the disk: ${(e as Error).message}`)
  }
}

export const config = { name: "kc-disk-watch", schedule: "*/30 * * * *" }

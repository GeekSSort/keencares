import { MedusaContainer } from "@medusajs/framework/types"
import { kc } from "./kc-service"
import { readRows } from "./read-all"

/** Records cash paid out of the drawer now. `ref` is the expense or purchase it belongs to. */
export async function payFromDrawer(container: MedusaContainer, input: { amount: number; reason: string; ref?: string | null }, staffId?: string) {
  if (input.amount <= 0) return
  await kc(container).createDrawerPayouts({ amount: Math.round(input.amount), reason: input.reason.slice(0, 200), ref: input.ref || null, created_by: staffId || null } as any)
}

/** The expense or purchase was entered by mistake: its drawer payment goes with it. Closings already saved keep their figures. */
export async function removePayouts(container: MedusaContainer, ref: string) {
  const rows = await kc(container).listDrawerPayouts({ ref } as any, { select: ["id"] })
  if (rows.length) await kc(container).deleteDrawerPayouts(rows.map((r) => r.id))
}

/** An expense's amount was corrected: what was taken from the drawer is corrected too, if the drawer has not been closed since. */
export async function correctPayout(container: MedusaContainer, ref: string, amount: number) {
  const service = kc(container)
  const [row] = await service.listDrawerPayouts({ ref } as any, { take: 1 })
  if (!row) return
  const [last] = await service.listCashClosings({}, { order: { created_at: "DESC" }, take: 1 })
  if (last && new Date(last.created_at) >= new Date(row.created_at)) return
  await service.updateDrawerPayouts({ id: row.id, amount: Math.round(amount) } as any)
}

/** What was paid out of the drawer from `since` (up to `until`). */
export async function paidOutSince(container: MedusaContainer, since: Date, until?: Date) {
  const rows = await readRows((skip, take) => kc(container).listDrawerPayouts({ created_at: until ? { $gte: since, $lt: until } : { $gte: since } } as any, { skip, take }))
  return rows.reduce((s, r) => s + Number(r.amount), 0)
}

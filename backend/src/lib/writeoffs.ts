import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { dhakaDay, dhakaMidnight } from "./dates"
import { costOf } from "./counter-rules"
import { changeStock } from "./counter-stock"
import { withKeyLock } from "./key-lock"
import { writeOffLoss } from "./finance"
import { kc } from "./kc-service"

export const WRITEOFF_REASONS = ["damaged", "expired", "lost", "own_use", "other"] as const
export type WriteOffReason = (typeof WRITEOFF_REASONS)[number]

async function shelf(container: MedusaContainer, variantId: string) {
  const { data } = await container.resolve(ContainerRegistrationKeys.QUERY).graph({
    entity: "variant",
    fields: ["id", "metadata", "manage_inventory", "product.title", "inventory_items.inventory.location_levels.stocked_quantity"],
    filters: { id: variantId },
  })
  const v = data[0] as any
  if (!v) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found")
  const stocked = ((v.inventory_items || []) as any[]).flatMap((ii) => ii.inventory?.location_levels || []).reduce((s: number, l: any) => s + Number(l.stocked_quantity || 0), 0)
  return { counted: !!v.manage_inventory, stocked, cost: costOf(v), title: (v.product?.title || "A product") as string }
}

/**
 * Takes pieces off the shelf that will never be sold (broken, past their date, missing, used in the shop) and
 * records what they cost. Lowering the quantity by hand would lose that: the loss must show in profit.
 */
export async function writeOff(container: MedusaContainer, input: { variant_id: string; quantity: number; reason: WriteOffReason; note?: string | null }, staffId?: string) {
  const s = await shelf(container, input.variant_id)
  if (!s.counted) throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Enter how many are on the shelf first, then write off the bad ones")
  if (input.quantity > s.stocked) throw new MedusaError(MedusaError.Types.INVALID_DATA, `Only ${s.stocked} are on the shelf`)
  // the record first: if the stock update then fails, the loss is not forgotten
  const row = await kc(container).createWriteOffs({ variant_id: input.variant_id, title: s.title, quantity: input.quantity, cost: s.cost, reason: input.reason, day: dhakaDay(new Date()), note: input.note || null, created_by: staffId || null } as any)
  await changeStock(container, input.variant_id, -input.quantity, { floorAtZero: true })
  return { ...row, loss: writeOffLoss([{ quantity: input.quantity, cost: s.cost }]) }
}

/** Entered by mistake: the pieces go back on the shelf and the loss disappears. */
export async function undoWriteOff(container: MedusaContainer, id: string) {
  const service = kc(container)
  // one at a time per write-off: pressed twice, it put the pieces back twice
  return withKeyLock(`writeoff:${id}`, async () => {
    const row = await service.retrieveWriteOff(id) // the second call finds it gone and says so
    const s = await shelf(container, row.variant_id).catch(() => null)
    if (s?.counted) await changeStock(container, row.variant_id, Number(row.quantity))
    await service.deleteWriteOffs(id)
    return row
  })
}

/** Write-offs of the last `days` Dhaka days, newest first, and what they cost in all. */
export async function listWriteOffs(container: MedusaContainer, days = 30) {
  const items = await kc(container).listWriteOffs({ day: { $gte: dhakaDay(dhakaMidnight(days - 1)) } } as any, { order: { created_at: "DESC" }, take: 1000 })
  return { items, loss: writeOffLoss(items.map((r) => ({ quantity: Number(r.quantity), cost: r.cost === null ? null : Number(r.cost) }))) }
}

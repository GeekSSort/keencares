import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { countryPath, storefrontUrl } from "../lib/urls"
import { SMS } from "../lib/sms-texts"
import { kc } from "../lib/kc-service"
import { sendSms } from "../lib/sms"
import { readRows } from "../lib/read-all"
import { websiteShows } from "../lib/website"

/** Every 30 minutes: text customers whose "notify me" product is back in stock. */
export default async function backInStock(container: MedusaContainer) {
  const service = kc(container)
  // every waiting alert, oldest first: it read an unordered first 1,000, and alerts for products that never come back stay for ever, so once 1,000 of
  // those piled up the newer alerts were never read and nobody was texted
  const alerts = await readRows((skip, take) => service.listStockAlerts({ notified_at: null }, { order: { created_at: "ASC", id: "ASC" }, skip, take }))
  if (!alerts.length) return
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const ids = [...new Set(alerts.map((a: any) => a.product_id))]
  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "title", "handle", "status", "sales_channels.id", "variants.id", "variants.manage_inventory", "variants.allow_backorder", "variants.inventory_items.inventory.location_levels.available_quantity"],
    filters: { id: ids },
  })
  const shows = await websiteShows(container)
  const available = (v: any) =>
    !v.manage_inventory || v.allow_backorder ||
    (v.inventory_items || []).some((ii: any) => (ii.inventory?.location_levels || []).some((l: any) => Number(l.available_quantity) > 0))

  for (const a of alerts as any[]) {
    const p: any = products.find((x: any) => x.id === a.product_id)
    // hidden from the website: the alert waits, the link in the text would not open
    if (!p || p.status !== "published" || !shows(p)) continue
    const variants = a.variant_id ? p.variants.filter((v: any) => v.id === a.variant_id) : p.variants
    if (!variants.some(available)) continue
    const url = `${storefrontUrl()}/${countryPath()}/products/${p.handle}`
    // marked as notified only when the text was sent: a cap, a bad number or a gateway that is down returns false, and the alert used to be closed anyway
    if (await sendSms(container, a.phone, SMS.backInStock(p.title, url), "back-in-stock")) await service.updateStockAlerts({ id: a.id, notified_at: new Date() })
  }
}

export const config = { name: "kc-back-in-stock", schedule: "*/30 * * * *" }

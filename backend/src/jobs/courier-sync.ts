import { MedusaContainer } from "@medusajs/framework/types"
import { syncCourierStatuses } from "../lib/courier-sync"

export default async function courierSync(container: MedusaContainer) {
  await syncCourierStatuses(container)
}

export const config = { name: "kc-courier-sync", schedule: "*/30 * * * *" }

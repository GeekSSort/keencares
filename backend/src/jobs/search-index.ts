import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { syncIndex } from "../lib/search-engine"

let failedAt = 0

/**
 * Every minute, when the shop runs Elasticsearch: rebuild its index if a product's words changed (or it has none). Looking at the database
 * instead of listening for events also catches the shop's own write paths and a fresh, empty Elasticsearch. Never throws.
 */
export default async function searchIndex(container: MedusaContainer) {
  try {
    const n = await syncIndex(container.resolve(ContainerRegistrationKeys.PG_CONNECTION) as any)
    if (n !== null) console.log(`[search] index rebuilt: ${n} products`)
  } catch (e) {
    if (Date.now() - failedAt > 15 * 60_000) {
      failedAt = Date.now()
      console.log(`[search] could not build the Elasticsearch index: ${(e as Error).message}`)
    }
  }
}

export const config = { name: "kc-search-index", schedule: "* * * * *" }

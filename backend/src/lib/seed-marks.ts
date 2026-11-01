import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

/**
 * "This one-time data step has already run on this database", kept in `store.metadata.kc_seeded` (a list of step names).
 * Deploys run the seed scripts every time; a marker is what makes each of them run once, so a post the owner deletes later is not
 * put back and a product description they have edited is not tidied again.
 */
const KEY = "kc_seeded"

async function theStore(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "store", fields: ["id", "metadata"], pagination: { take: 1 } })
  return data[0] as { id: string; metadata?: Record<string, any> | null } | undefined
}

export async function alreadySeeded(container: MedusaContainer, step: string): Promise<boolean> {
  const store = await theStore(container)
  const done = store?.metadata?.[KEY]
  return Array.isArray(done) && done.includes(step)
}

export async function markSeeded(container: MedusaContainer, step: string): Promise<void> {
  const store = await theStore(container)
  if (!store) return
  const done: string[] = Array.isArray(store.metadata?.[KEY]) ? store.metadata![KEY] : []
  if (done.includes(step)) return
  await container.resolve("store").updateStores(store.id, { metadata: { ...(store.metadata || {}), [KEY]: [...done, step] } })
}

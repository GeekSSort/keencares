import { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { withKeyLock } from "./key-lock"

/**
 * Saves some keys of the store's metadata (the shop's settings: `kc_tax`, `kc_loyalty`, `kc_couriers`, ...). Nine places did the same thing: read the
 * store at the start, work for a while (validation, a workflow), then write `{ ...theOldMetadata, myKey }` back. A second settings screen saved in
 * between had its key written over by the old copy, silently: tax or a courier key reverted. Now the store is read again at the moment of writing,
 * under one lock, and only the given keys change. In memory, so right for the one server the shop runs on.
 */
export function saveStoreMeta(container: MedusaContainer, patch: Record<string, unknown>) {
  return withKeyLock("store-meta", async () => {
    const stores = container.resolve(Modules.STORE)
    const [store] = await stores.listStores({}, { take: 1, select: ["id", "metadata"] })
    if (!store) throw new MedusaError(MedusaError.Types.NOT_FOUND, "The store is not set up yet")
    await stores.updateStores(store.id, { metadata: { ...(store.metadata || {}), ...patch } })
    return patch
  })
}

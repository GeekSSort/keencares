import type { MedusaNextFunction, MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { createSalesChannelsWorkflow, linkProductsToSalesChannelWorkflow } from "@medusajs/medusa/core-flows"
import { bumpCatalogVersion } from "./catalog-cache"
import { withKeyLock } from "./key-lock"
import { graphAll } from "./read-all"
import { variantIdsIn } from "./restricted"

/**
 * "Hide from website": a product stays published (Inventory, the till and purchases keep it) and is only taken off the shop's sales channel.
 * Medusa's own Store API then leaves it out of every list, search, category and product page, because the website's key sees that channel only.
 *
 * **Medusa ignores sales channels while the shop has only one**, so the first hide creates a second, empty one (`HIDDEN_CHANNEL`). Before it
 * does, every published product that is in no shop channel is added to the shop's, so nothing else disappears when filtering starts.
 * Until that second channel exists nothing is hidden.
 *
 * What does NOT go through the website's key is checked here: carts, orders, bundles and the messages that link to a product.
 */

export const HIDDEN_MESSAGE = "This product is not sold on the website at the moment."
export const HIDDEN_CHANNEL = "Hidden from website (do not delete)"

type Channelled = { sales_channels?: ({ id: string } | null)[] | null } | null | undefined

/** Is this product listed in any of these sales channels? */
export function isOnWebsite(product: Channelled, channelIds: string[]) {
  return (product?.sales_channels || []).some((c) => !!c && channelIds.includes(c.id))
}

/** The shop's channel (the first one, the same the till and "Add product" use) and whether Medusa filters by channel yet. */
async function channelState(container: MedusaContainer) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "sales_channel", fields: ["id"], pagination: { take: 2, order: { created_at: "ASC" } } })
  const rows = data as { id: string }[]
  return { shop: rows[0]?.id ?? null, filtering: rows.length > 1 }
}

/** "Does the website show this product?" for code that reads products without the website's key. Needs `sales_channels.id` on the product. */
export async function websiteShows(container: MedusaContainer): Promise<(product: Channelled) => boolean> {
  const { shop, filtering } = await channelState(container)
  return (product) => !filtering || (!!shop && isOnWebsite(product, [shop]))
}

/** Makes Medusa filter by channel without changing what the website shows today. */
async function startFiltering(container: MedusaContainer, shop: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await graphAll(query, { entity: "product", fields: ["id", "sales_channels.id"], filters: { status: "published" } })
  const missing = (data as any[]).filter((p) => !isOnWebsite(p, [shop])).map((p) => p.id as string)
  if (missing.length) await linkProductsToSalesChannelWorkflow(container).run({ input: { id: shop, add: missing } })
  await createSalesChannelsWorkflow(container).run({ input: { salesChannelsData: [{ name: HIDDEN_CHANNEL, description: "Keeps hidden products hidden. Deleting it shows them again." }] } })
}

/** Shows or hides one product on the website. Safe to repeat. */
export async function setOnWebsite(container: MedusaContainer, productId: string, visible: boolean) {
  // one change at a time: two first hides must not make two channels
  return withKeyLock("website-visibility", async () => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const [{ data }, shows, { shop, filtering }] = await Promise.all([
      query.graph({ entity: "product", fields: ["id", "title", "sales_channels.id"], filters: { id: productId } }),
      websiteShows(container),
      channelState(container),
    ])
    const product = (data as any[])[0]
    if (!product || !shop) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Product not found")
    const changed = shows(product) !== visible
    if (changed) {
      if (!filtering) await startFiltering(container, shop)
      await linkProductsToSalesChannelWorkflow(container).run({ input: { id: shop, add: visible ? [productId] : [], remove: visible ? [] : [productId] } })
      await bumpCatalogVersion("website visibility")
    }
    return { title: product.title as string, changed, on_website: visible }
  })
}

/** The titles among these variants' products that are not sold on these channels. */
export async function hiddenTitles(container: MedusaContainer, variantIds: string[], channelIds: string[]): Promise<string[]> {
  if (!variantIds.length || !channelIds.length || !(await channelState(container)).filtering) return []
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "variant", fields: ["id", "product.title", "product.sales_channels.id"], filters: { id: variantIds } })
  return [...new Set((data as any[]).filter((v) => v.product && !isOnWebsite(v.product, channelIds)).map((v) => v.product.title as string))]
}

/** Refuses a hidden product on adding a line and on creating a cart with lines, for the website, the app and a direct API call. */
export async function blockHidden(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const ids = variantIdsIn(req.body)
  const channels: string[] = (req as any).publishable_key_context?.sales_channel_ids || []
  if (!ids.length || !channels.length) return next()
  try {
    if ((await hiddenTitles(req.scope, ids, channels)).length) {
      res.status(400).json({ type: "not_allowed", message: HIDDEN_MESSAGE })
      return
    }
  } catch {
    /* let Medusa return its own error for bad ids */
  }
  next()
}

/**
 * Why a bag filled before a product was hidden cannot be ordered, or null. The till is exempt: it sells hidden products.
 */
export async function hiddenInCartProblem(container: MedusaContainer, cartId: string): Promise<string | null> {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({ entity: "cart", fields: ["id", "sales_channel_id", "metadata", "items.variant_id"], filters: { id: cartId } })
  const cart = (data as any[])[0]
  if (!cart?.sales_channel_id || cart.metadata?.kc_channel === "counter") return null
  const ids = (cart.items || []).map((i: any) => i?.variant_id).filter(Boolean)
  const titles = await hiddenTitles(container, ids, [cart.sales_channel_id])
  return titles.length ? `${titles.join(", ")} is not sold on the website at the moment. Remove it from your bag to place the order.` : null
}

import { type SubscriberConfig } from "@medusajs/framework"
import { bumpCatalogVersion } from "../lib/catalog-cache"

/**
 * Anything that changes what a shopper sees in the catalogue raises the catalogue version (lib/catalog-cache.ts), so the fast catalogue routes
 * stop serving what they kept. Medusa names these events two ways: the short name its workflows send (`product.updated`) and the module's own
 * (`product.product.updated`); both are listened for, because a write that goes straight to a module service sends only the second.
 *
 * What these events do NOT cover (so the cache also has a 60 second life, and the shop's own write paths call `bumpCatalogVersion` themselves):
 * a sale that starts or ends on its date, and the shop's direct module calls (`setPrice`, `setStock`, the automatic sales).
 */
const KINDS = ["created", "updated", "deleted"]
const THINGS = [
  "product",
  "product-variant",
  "product-category",
  "product-collection",
  "price-list",
  "inventory-item",
  "inventory-level",
  "reservation-item",
]
const MODULE_OF: Record<string, string> = {
  product: "product",
  "product-variant": "product",
  "product-category": "product",
  "product-collection": "product",
  "price-list": "pricing",
  "inventory-item": "inventory",
  "inventory-level": "inventory",
  "reservation-item": "inventory",
}

export const CATALOG_EVENTS: string[] = [
  ...THINGS.flatMap((t) => KINDS.flatMap((k) => [`${t}.${k}`, `${MODULE_OF[t]}.${t}.${k}`])),
  // an order takes pieces off the shelf (or puts them back): the reservation events cover it, these are the belt to those braces
  "order.placed",
  "order.canceled",
]

export default async function catalogVersionHandler({ event }: { event: { name: string } }) {
  await bumpCatalogVersion(event?.name || "event")
}

export const config: SubscriberConfig = { event: CATALOG_EVENTS }

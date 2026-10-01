"use server"

import { sdk } from "@lib/config"
import { getCacheOptions } from "./cookies"

/** Returns { value: id } for the given product tag values, e.g. ["best-seller", "trending"]. */
export const getTagIds = async (values: string[]): Promise<Record<string, string>> => {
  const next = { ...(await getCacheOptions("tags")) }
  return sdk.client
    .fetch<{ product_tags: { id: string; value: string }[] }>("/store/product-tags", {
      query: { value: values, fields: "id,value", limit: 50 },
      next,
      cache: "force-cache",
    })
    .then(({ product_tags }) => Object.fromEntries(product_tags.map((t) => [t.value, t.id])))
    .catch(() => ({}))
}

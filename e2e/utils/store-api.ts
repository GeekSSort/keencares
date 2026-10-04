import { APIRequestContext, expect } from "@playwright/test"
import { ENV } from "../config/env"

export type Buyable = { handle: string; title: string }

/** Picks products straight from the Store API, so tests don't depend on a hard-coded catalogue. */
export async function buyableProducts(request: APIRequestContext, count = 1): Promise<Buyable[]> {
  expect(ENV.publishableKey, "NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY not found in storefront/.env.local").toBeTruthy()
  const res = await request.get(`${ENV.backend}/store/products`, {
    headers: { "x-publishable-api-key": ENV.publishableKey },
    params: { limit: 40, fields: "handle,title,metadata,*variants,+variants.inventory_quantity" },
  })
  expect(res.ok(), `Store API /store/products returned ${res.status()}`).toBeTruthy()
  const { products } = await res.json()
  const ok = (products as any[]).filter((p) => {
    const v = p.variants?.[0]
    const inStock = v && (!v.manage_inventory || v.allow_backorder || (v.inventory_quantity ?? 0) > 2)
    return p.variants?.length === 1 && inStock && !p.metadata?.kc_restricted
  })
  expect(ok.length, "no in-stock, unrestricted, single-variant product to buy").toBeGreaterThanOrEqual(count)
  return ok.slice(0, count).map((p) => ({ handle: p.handle, title: p.title }))
}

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

const keyHeader = () => ({ "x-publishable-api-key": ENV.publishableKey })

/** The free-delivery amount the shop uses now (0 = none), from the same public route the storefront reads. */
export async function freeDeliveryOver(request: APIRequestContext): Promise<number> {
  const res = await request.get(`${ENV.backend}/store/kc/delivery`, { headers: keyHeader() })
  expect(res.ok(), `/store/kc/delivery returned ${res.status()}`).toBeTruthy()
  return Number((await res.json()).delivery?.free_over) || 0
}

/**
 * A new bag made through the Store API, worth at least `atLeast` taka (or, with `below`, one piece that costs less than it), with no
 * delivery method on it yet. Returns the cart id, for the `_medusa_cart_id` cookie.
 */
export async function bagWorth(request: APIRequestContext, amount: number, below = false): Promise<string> {
  const { regions } = await (await request.get(`${ENV.backend}/store/regions`, { headers: keyHeader() })).json()
  const region = regions[0].id
  const res = await request.get(`${ENV.backend}/store/products`, {
    headers: keyHeader(),
    params: { limit: 60, region_id: region, fields: "handle,metadata,*variants,+variants.inventory_quantity,*variants.calculated_price" },
  })
  const { products } = await res.json()
  const pick = (products as any[])
    .filter((p) => p.variants?.length === 1 && !p.metadata?.kc_restricted)
    .map((p) => ({ v: p.variants[0], price: Number(p.variants[0].calculated_price?.calculated_amount) || 0 }))
    .filter(({ v, price }) => price > 0 && (below ? price < amount : true))
    .map(({ v, price }) => ({ v, price, qty: below ? 1 : Math.ceil(amount / price) }))
    .find(({ v, qty }) => !v.manage_inventory || v.allow_backorder || (v.inventory_quantity ?? 0) >= qty + 2)
  expect(pick, `no product to fill a bag ${below ? "under" : "over"} ৳${amount}`).toBeTruthy()
  const made = await request.post(`${ENV.backend}/store/carts`, {
    headers: keyHeader(),
    data: { region_id: region, items: [{ variant_id: pick!.v.id, quantity: pick!.qty }] },
  })
  expect(made.ok(), `making the bag returned ${made.status()}`).toBeTruthy()
  return (await made.json()).cart.id
}

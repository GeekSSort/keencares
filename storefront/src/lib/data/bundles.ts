"use server"

import { sdk } from "@lib/config"
import { revalidateTag } from "next/cache"
import { getOrSetCart } from "./cart"
import { getCacheTag } from "./cookies"
import { getRegion } from "./regions"
import { getT } from "@lib/i18n/server"

export type BundleLine = {
  product_id: string
  variant_id: string
  quantity: number
  title: string
  variant_title: string | null
  handle: string
  thumbnail: string | null
  unit_price: number
  bundle_unit_price: number
  in_stock: boolean
}
export type Bundle = {
  id: string
  title: string
  handle: string
  description: string | null
  image: string | null
  badge: string | null
  theme: string
  lines: BundleLine[]
  original_total: number
  bundle_total: number
  saving: number
  saving_percent: number
  available: boolean
}

export async function listBundles(countryCode: string, filter: { product_id?: string; handle?: string } = {}) {
  const region = await getRegion(countryCode)
  if (!region) return [] as Bundle[]
  return sdk.client
    .fetch<{ bundles: Bundle[] }>("/store/bundles", {
      query: { region_id: region.id, ...filter },
      next: { revalidate: 120, tags: ["bundles"] },
      cache: "force-cache",
    })
    .then((r) => r.bundles)
    .catch(() => [] as Bundle[])
}

export async function addBundleToCart(bundleId: string, countryCode: string) {
  try {
    const cart = await getOrSetCart(countryCode)
    if (!cart) throw new Error((await getT())("Couldn't open your bag", "আপনার ব্যাগ খোলা যায়নি"))
    await sdk.client.fetch(`/store/bundles/${bundleId}/add`, { method: "POST", body: { cart_id: cart.id } })
    revalidateTag(await getCacheTag("carts"), { expire: 0 })
    revalidateTag(await getCacheTag("fulfillment"), { expire: 0 })
    return { ok: true, error: null as string | null }
  } catch (e: any) {
    return { ok: false, error: e?.message || (await getT())("Couldn't add the bundle", "কম্বো যোগ করা যায়নি") }
  }
}

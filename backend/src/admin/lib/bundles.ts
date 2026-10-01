import { sdk } from "./sdk"

export type BundleItem = { product_id: string; variant_id: string; quantity: number }
export type Bundle = {
  id: string
  title: string
  handle: string
  description: string | null
  image: string | null
  badge: string | null
  theme: string
  items: BundleItem[]
  discount_type: "percent" | "fixed_price"
  discount_value: number
  active: boolean
  rank: number
  starts_at: string | null
  ends_at: string | null
  priced?: { original_total: number; bundle_total: number; saving_percent: number; available: boolean; lines: { title: string; thumbnail: string | null; quantity: number }[] } | null
}
export const listBundles = () => sdk.client.fetch<{ bundles: Bundle[] }>("/admin/kc/bundles")
export const getBundle = (id: string) => sdk.client.fetch<{ bundle: Bundle }>(`/admin/kc/bundles/${id}`)
export const saveBundle = (id: string | null, body: Partial<Bundle>) =>
  sdk.client.fetch<{ bundle: Bundle }>(id ? `/admin/kc/bundles/${id}` : "/admin/kc/bundles", { method: "POST", body })
export const deleteBundle = (id: string) => sdk.client.fetch(`/admin/kc/bundles/${id}`, { method: "DELETE" })
export const taka = (n: number) => "৳" + Math.round(Number(n) || 0).toLocaleString("en-IN")

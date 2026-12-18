import { getRegion } from "./regions"

const API = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000"
const KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""

/**
 * The product ids for a search, best first, when the shop runs Elasticsearch (the backend marks such an answer `engine`). Null otherwise, or
 * when it cannot be asked: the results page then searches with Medusa's `q`, as it always has.
 */
export async function engineMatches(q: string, countryCode: string): Promise<string[] | null> {
  try {
    const region = await getRegion(countryCode)
    if (!region) return null
    const qs = new URLSearchParams({ region_id: region.id, q, limit: "100" })
    const res = await fetch(`${API}/store/fast-products?${qs}`, {
      headers: { "x-publishable-api-key": KEY },
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(8_000),
    })
    if (!res.ok) return null
    const { products, engine } = (await res.json()) as { products: { id: string }[]; engine?: boolean }
    return engine && products.length ? products.map((p) => p.id) : null
  } catch {
    return null
  }
}

import { listCategories } from "@lib/data/categories"
import { listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import AllYouNeed from "@modules/home/components/all-you-need"
import { Metadata } from "next"

// Test page for the "All you need" section before it goes on the home page.
export const metadata: Metadata = { title: "All you need", robots: { index: false, follow: false } }

export default async function AllYouNeedPage(props: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await props.params
  const region = await getRegion(countryCode)
  if (!region) return null
  const categories = await listCategories({ fields: "id,name,handle,rank,parent_category_id" })
  const tiles = await Promise.all(
    categories
      .filter((c) => !c.parent_category_id)
      .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
      .map(async (c) => {
        const { response } = await listProducts({ regionId: region.id, queryParams: { category_id: [c.id], limit: 3 } }).catch(() => ({ response: { products: [], count: 0 } }))
        return { name: c.name, handle: c.handle, href: `/categories/${c.handle}`, count: response.count, images: response.products.map((p) => p.thumbnail).filter(Boolean) as string[] }
      })
  )
  return <AllYouNeed tiles={tiles.filter((t) => t.count > 0)} />
}

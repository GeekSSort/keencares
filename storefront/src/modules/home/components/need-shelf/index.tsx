import { HttpTypes } from "@medusajs/types"
import ProductPreview from "@modules/products/components/product-preview"
import Shelf from "./shelf"

export type NeedCategory = {
  handle: string
  name: string
  description?: string | null
  products: HttpTypes.StoreProduct[]
}

export default function NeedShelf({ categories }: { categories: NeedCategory[] }) {
  const withProducts = categories.filter((c) => c.products.length)
  if (!withProducts.length) return null

  return (
    <Shelf
      tabs={withProducts.map((c) => ({
        handle: c.handle,
        name: c.name,
        description: c.description ?? "",
        panel: (
          <ul className="kc-shelf grid grid-cols-2 small:grid-cols-3 medium:grid-cols-4 gap-3 small:gap-4">
            {c.products.slice(0, 8).map((p) => (
              <li key={p.id} className="flex small:rounded-[30px] small:bg-white small:p-2.5 small:pb-4">
                <ProductPreview product={p} />
              </li>
            ))}
          </ul>
        ),
      }))}
    />
  )
}

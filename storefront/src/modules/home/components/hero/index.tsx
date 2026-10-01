import { themeFor } from "@lib/util/category-theme"
import { getProductPrice } from "@lib/util/get-product-price"
import { HttpTypes } from "@medusajs/types"
import HeroSlides, { Slide } from "./hero-slides"

const toItem = (p: HttpTypes.StoreProduct) => ({
  handle: p.handle,
  title: p.title,
  thumbnail: p.thumbnail!,
  price: getProductPrice({ product: p }).cheapestPrice?.calculated_price,
})

export default function Hero({
  featured,
  categories,
}: {
  featured: HttpTypes.StoreProduct[]
  categories: { handle: string; name: string; description?: string | null; products: HttpTypes.StoreProduct[] }[]
}) {
  const slides: Slide[] = [
    {
      key: "brand",
      label: "KeenCares",
      lines: ["সঠিক পণ্য,", "সঠিক যত্ন"],
      sub: "Original supplements, health care and beauty from the USA, UK and Korea. Pay in cash when it arrives.",
      cta: { label: "Shop best sellers", href: "#best-sellers" },
      theme: themeFor("supplements"),
      products: featured.filter((p) => p.thumbnail).slice(0, 3).map(toItem),
    },
    ...categories
      .filter((c) => c.handle !== "supplements" && c.products.filter((p) => p.thumbnail).length >= 2)
      .slice(0, 3)
      .map((c) => ({
        key: c.handle,
        label: c.name,
        lines: c.name.split(" & ").length > 1 ? [c.name.split(" & ")[0] + " &", c.name.split(" & ")[1]] : [c.name],
        sub: c.description || "",
        cta: { label: `Shop ${c.name}`, href: `/categories/${c.handle}` },
        theme: themeFor(c.handle),
        products: c.products.filter((p) => p.thumbnail).slice(0, 3).map(toItem),
      })),
  ]

  return <HeroSlides slides={slides} />
}

import type { CategoryTheme } from "@lib/util/category-theme"

export type DealTileData = {
  id: string
  handle: string
  title: string
  brand: string | null
  thumbnail: string
  price: string
  original: string
  percent: number
  /** draw the round "% Off" badge over the photo (the admin's Display switch); the prices are shown either way */
  showPill?: boolean
  save: string
  variantId: string | null
  /** the product's review average and count, when it has reviews */
  rating?: { average: number; count: number } | null
}

export type BundleTileData = { title: string; percent: number; total: string; original: string; images: string[]; count: number }

export type HeroProduct = { handle: string; title: string; thumbnail: string; price?: string; variantId?: string | null }

export type CatSlide = {
  handle: string
  name: string
  description?: string | null
  theme: CategoryTheme
  products: HeroProduct[]
}

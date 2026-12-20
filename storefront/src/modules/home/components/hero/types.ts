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
  /** the analytics item for its Add button (lib/tracking/item.ts cardData) */
  track?: string
  /** the product's review average and count, when it has reviews */
  rating?: { average: number; count: number } | null
}

export type BundleTileData = { title: string; percent: number; total: string; original: string; images: string[]; count: number }

/** An uploaded slide picture. `optimise` is decided on the server (`canOptimise()` reads a server-only setting) so the page hydrates the same everywhere. */
export type HeroPicture = { src: string; optimise: boolean }

/** An extra slide of the big slider the owner added in Admin > Banners (place "Slide in the big slider"): a finished picture, a headline, a button and its link. */
export type CustomSlide = { id: string; title: string; picture: HeroPicture; link: string | null; button: string }

export type HeroProduct = { handle: string; title: string; thumbnail: string; price?: string; variantId?: string | null }

export type CatSlide = {
  handle: string
  name: string
  description?: string | null
  theme: CategoryTheme
  products: HeroProduct[]
  /** the finished picture the owner uploaded for this slide (category page > "Picture in the big banner"); none = draw the products ourselves */
  picture?: HeroPicture | null
}

/** One picture of the whole big slider (Admin > Banners > Big slider): the server prepares its resized addresses. A phone uses `phoneSrc` when the slide has one. */
export type PosterSlide = { id: string; title: string; src: string; srcSet?: string; phoneSrc?: string; phoneSrcSet?: string; link: string | null }

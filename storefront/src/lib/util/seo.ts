/**
 * Open Graph for pages that set their own `openGraph`. Next replaces the site-wide object (root layout) instead of merging it,
 * so a page that sets only title / description / images loses the site name and its URL, and a page with no `images` loses the
 * shared picture. Each such page spreads `ogCommon()` and falls back to `OG_IMAGE`.
 */
export const OG_IMAGE = {
  url: "/opengraph-image.jpg", // src/app/opengraph-image.jpg, 1200x630
  width: 1200,
  height: 630,
  alt: "KeenCares: right product, right care. Original healthcare, supplements and beauty in Bangladesh, cash on delivery.",
}

export const ogCommon = (url: string) => ({ siteName: "KeenCares", url })

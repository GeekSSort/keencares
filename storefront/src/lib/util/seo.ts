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

/** Products that exist for the checkout, not for search: left out of the sitemap and marked noindex. */
export const UTILITY_PRODUCT_HANDLES = ["partial-payment"]

/** A sitemap address: the slug percent-encoded once, so it equals the page's canonical (Bangla slugs are raw UTF-8 otherwise). */
export const sitemapSlug = (slug: string) => encodeURI(decodeURI(slug))

/** The title people search for: "<product> Price in Bangladesh", kept inside what a result shows (the layout adds " | KeenCares"). */
export const productTitle = (title: string) => {
  const t = title.trim().replace(/^\p{Ll}/u, (c) => c.toUpperCase()) // some imported names start in lower case
  const withPrice = `${t} Price in Bangladesh`
  return withPrice.length + " | KeenCares".length <= 70 ? withPrice : t
}

/** A description for a search result or structured data: what the owner wrote, without the writer's scaffolding some imports carry. */
export const cleanSnippet = (raw?: string | null) =>
  (raw ?? "")
    .split(/Keywords? Included:|Focus Keywords?\s*:|Many people search for:/i)[0]
    .replace(/\b(Product (Title|Description|Details)|Short Description|Excerpt)\b\s*[:\-\u2013]?/gi, " ")
    .replace(/^[\s\u00b7\u2022:\-\u2013]+/, "")
    .replace(/\s+/g, " ")
    .trim()

/** A price is promised for 30 days from today; Google wants the date in the product markup. */
export const priceValidUntil = () => new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10)

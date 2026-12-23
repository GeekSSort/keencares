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

/** False for a product saved with no name worth showing ("", "-", "123", "Untitled", "Copy of ..."): it is kept out of the sitemap until it has one. */
export const hasRealName = (title?: string | null) => {
  const t = (title ?? "").trim()
  return (t.match(/\p{L}/gu) ?? []).length >= 3 && !/^(untitled|copy of\b|test( product)?\b[\s\d]*$|new product$)/i.test(t)
}

/** A sitemap address: the slug percent-encoded once, so it equals the page's canonical (Bangla slugs are raw UTF-8 otherwise). */
export const sitemapSlug = (slug: string) => encodeURI(decodeURI(slug))

/** One space between words: a name pasted with double spaces ("Gum  105 pieces") reads badly in a result. */
export const tidyName = (s: string) => s.replace(/\s+/g, " ").trim()

// a "(...)" that holds a pack size ("(200 ml)", "(90 softgels)") is worth keeping when a name has to be shortened
const SIZE = /\d\s?(ml|l|g|gm|kg|mg|mcg|iu|tabs?|tablets?|caps?|capsules?|softgels?|pcs|pieces|sachets?|packs?)\b/i

/**
 * A name shortened to fit a search result: "(...)" asides (ingredient lists, "Vegan Formula") go, unless they hold a pack size.
 * A name with no such aside, or one that would be left too short, comes back as it was (only tidied).
 */
export const shortName = (name: string, max: number) => {
  const t = tidyName(name)
  if (t.length <= max) return t
  const without = tidyName(t.replace(/\s*[(\[]([^)\]]*)[)\]]/g, (m, inner: string) => (SIZE.test(inner) ? m : " "))).replace(/\s+([,.])/g, "$1")
  return without.length >= 12 ? without : t
}

const SUFFIX = " | KeenCares" // the layout adds it to every title
const PRICE_WORDS = " Price in Bangladesh"

/** The title people search for: "<product> Price in Bangladesh", kept inside what a result shows (the layout adds " | KeenCares"). */
export const productTitle = (title: string) => {
  const t = tidyName(title).replace(/^\p{Ll}/u, (c) => c.toUpperCase()) // some imported names start in lower case
  const room = 70 - SUFFIX.length
  if (t.length + PRICE_WORDS.length <= room) return t + PRICE_WORDS
  const short = shortName(t, room - PRICE_WORDS.length) // a long supplier name loses its "(...)" aside so the price phrase still fits
  return short.length + PRICE_WORDS.length <= room ? short + PRICE_WORDS : t
}

/**
 * A description for a search result or structured data: what the owner wrote, without the writer's scaffolding some imports carry
 * (a leading "Title <name> | Keencares", "Full SEO Package", "Specifications Attribute Details", keyword lists).
 */
export const cleanSnippet = (raw?: string | null) =>
  (raw ?? "")
    .split(/Keywords? Included:|Focus Keywords?\s*:|Many people search for:|Full SEO Package|Specifications?\s+Attribute\s+Details/i)[0]
    .replace(/^\s*Title\b.*?\|\s*Keen\s?cares\b\s*/i, "") // a leading "Title <name> | Keencares"
    .replace(/\b(Product (Title|Description|Details)|Short Description|Excerpt)\b\s*[:\-\u2013]?/gi, " ")
    .replace(/^[\s\u00b7\u2022:\-\u2013]+/, "")
    .replace(/\s+/g, " ")
    .trim()

/**
 * The description under a product in a search result, 155 characters at most: the price first (the results of the big pharmacy sites
 * show it), "original" and cash on delivery, then the owner's own words once the scaffolding is gone. With too little left to say
 * anything, a plain sentence about the product stands in. `price` is the text already on the page ("৳1,590"), never worked out here.
 */
export const productDescription = (name: string, raw?: string | null, price?: string | null) => {
  const head = [price, "Original", "Cash on delivery"].filter(Boolean).join(" \u00b7 ") + ". "
  const clean = cleanSnippet(raw)
  const body = clean.length >= 40 ? clean : `${tidyName(name)}: original, imported. Delivery all over Bangladesh.`
  const text = head + body
  return text.length > 155 ? text.slice(0, 152).replace(/\s+\S*$/, "") + "\u2026" : text
}

/** A price is promised for 30 days from today; Google wants the date in the product markup. */
export const priceValidUntil = () => new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10)

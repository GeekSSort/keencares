/**
 * JSON for a `<script type="application/ld+json">`. `JSON.stringify` alone is not safe there: a product name or article title that
 * contains `</script>` would end the tag and let the rest run as HTML. `<` and the two line separators are written as escapes, which
 * JSON readers (search engines included) decode back to the same text.
 */
export const jsonLd = (data: unknown): string =>
  JSON.stringify(data).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029")

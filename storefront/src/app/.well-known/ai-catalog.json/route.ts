import { getBaseURL, publicApiURL } from "@lib/util/env"

/** Agentic Resource Discovery manifest: what an agent can read or call on this shop. */
export function GET() {
  const base = getBaseURL()
  const host = new URL(base).hostname
  const api = publicApiURL()
  const entries = [
    {
      identifier: `urn:air:${host}:docs:site-guide`,
      displayName: "KeenCares site guide",
      description: "A plain-text guide to the shop: products, delivery, returns, help pages and the sitemap.",
      type: "text/plain",
      url: `${base}/llms.txt`,
      representativeQueries: ["What does KeenCares sell?", "How does delivery work in Bangladesh?", "Does KeenCares offer cash on delivery?"],
    },
    {
      identifier: `urn:air:${host}:server:catalogue`,
      displayName: "KeenCares catalogue (MCP server)",
      description: "Read-only MCP server: search the catalogue and read a product.",
      type: "application/mcp-server-card+json",
      url: `${base}/.well-known/mcp/server-card.json`,
      representativeQueries: ["Search KeenCares for magnesium supplements", "What does this product cost in BDT?", "Is this product in stock?"],
    },
    ...(api
      ? [{
          identifier: `urn:air:${host}:api:store-api`,
          displayName: "KeenCares store API",
          description: "Public store API (OpenAPI): browse products and categories, read reviews, track an order, sign in a customer.",
          type: "application/vnd.oai.openapi+json",
          url: `${api}/docs/openapi.json`,
          representativeQueries: ["List products in a category", "Track an order by number", "Get the reviews of a product", "Check delivery fees"],
        }]
      : []),
  ]
  return new Response(JSON.stringify({ specVersion: "1.0", host: { displayName: "KeenCares", identifier: host, documentationUrl: `${base}/llms.txt` }, entries }), {
    headers: { "content-type": "application/json", "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" },
  })
}

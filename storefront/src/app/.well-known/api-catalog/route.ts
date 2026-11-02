import { publicApiURL } from "@lib/util/env"

/** RFC 9727: where the shop's public API is described. Empty linkset when the API address is not configured. */
export function GET() {
  const api = publicApiURL()
  const linkset = api
    ? [{
        anchor: `${api}/store`,
        "service-desc": [{ href: `${api}/docs/openapi.json`, type: "application/vnd.oai.openapi+json" }],
        "service-doc": [{ href: `${api}/docs`, type: "text/html" }],
        status: [{ href: `${api}/health`, type: "text/plain" }],
      }]
    : []
  return new Response(JSON.stringify({ linkset }), {
    headers: { "content-type": 'application/linkset+json; profile="https://www.rfc-editor.org/info/rfc9727"', "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" },
  })
}

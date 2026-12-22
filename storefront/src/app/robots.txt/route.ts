import { allowIndexing, getBaseURL } from "@lib/util/env"
import { robotsBody } from "@lib/util/robots"

/**
 * robots.txt as a route, not app/robots.ts: Next's robots helper cannot write the Content-Signal line.
 * The text itself is built in lib/util/robots.ts (and checked by robots.check.mts).
 */
export function GET() {
  return new Response(robotsBody(getBaseURL(), allowIndexing()), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } })
}

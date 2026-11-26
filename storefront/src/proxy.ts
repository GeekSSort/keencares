import { HttpTypes } from "@medusajs/types"
import { NextRequest, NextResponse } from "next/server"
import { DEFAULT_COUNTRY } from "@lib/util/country-path"
import { markdownEligible, wantsMarkdown } from "@lib/util/markdown-negotiation"
import { CDN_CACHE_HEADER, pageCacheControl } from "@lib/util/page-cache"
import { PRIVATE_PATHS } from "@lib/util/private-paths"

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL
const PUBLISHABLE_API_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
const DEFAULT_REGION = process.env.NEXT_PUBLIC_DEFAULT_REGION || "us"

const regionMapCache = {
  regionMap: new Map<string, HttpTypes.StoreRegion>(),
  regionMapUpdated: Date.now(),
}

async function getRegionMap(cacheId: string) {
  const { regionMap, regionMapUpdated } = regionMapCache

  if (!BACKEND_URL) {
    throw new Error(
      "proxy.ts: Error fetching regions. Did you set up regions in your Medusa Admin and define a MEDUSA_BACKEND_URL environment variable? Note that the variable is no longer named NEXT_PUBLIC_MEDUSA_BACKEND_URL."
    )
  }

  if (
    !regionMap.keys().next().value ||
    regionMapUpdated < Date.now() - 3600 * 1000
  ) {
    // Fetch regions from Medusa. We can't use the JS client here to keep the proxy lightweight.
    const { regions } = await fetch(`${BACKEND_URL}/store/regions`, {
      headers: {
        "x-publishable-api-key": PUBLISHABLE_API_KEY!,
      },
      next: {
        revalidate: 3600,
        tags: [`regions-${cacheId}`],
      },
      cache: "force-cache",
    }).then(async (response) => {
      const json = await response.json()

      if (!response.ok) {
        throw new Error(json.message)
      }

      return json
    })

    if (!regions?.length) {
      throw new Error(
        "No regions found. Please set up regions in your Medusa Admin."
      )
    }

    // Create a map of country codes to regions.
    regions.forEach((region: HttpTypes.StoreRegion) => {
      region.countries?.forEach((c) => {
        regionMapCache.regionMap.set(c.iso_2 ?? "", region)
      })
    })

    regionMapCache.regionMapUpdated = Date.now()
  }

  return regionMapCache.regionMap
}

/**
 * Fetches regions from Medusa and sets the region cookie.
 * @param request
 * @param response
 */
async function getCountryCode(
  request: NextRequest,
  regionMap: Map<string, HttpTypes.StoreRegion | number>
) {
  try {
    let countryCode

    const vercelCountryCode = request.headers
      .get("x-vercel-ip-country")
      ?.toLowerCase()

    const urlCountryCode = request.nextUrl.pathname.split("/")[1]?.toLowerCase()

    if (urlCountryCode && regionMap.has(urlCountryCode)) {
      countryCode = urlCountryCode
    } else if (vercelCountryCode && regionMap.has(vercelCountryCode)) {
      countryCode = vercelCountryCode
    } else if (regionMap.has(DEFAULT_REGION)) {
      countryCode = DEFAULT_REGION
    } else if (regionMap.keys().next().value) {
      countryCode = regionMap.keys().next().value
    }

    return countryCode
  } catch {
    if (process.env.NODE_ENV === "development") {
      console.error(
        "proxy.ts: Error getting the country code. Did you set up regions in your Medusa Admin and define a MEDUSA_BACKEND_URL environment variable? Note that the variable is no longer named NEXT_PUBLIC_MEDUSA_BACKEND_URL."
      )
    }
  }
}

/**
 * Middleware to handle region selection and onboarding status.
 */
export async function proxy(request: NextRequest) {
  // The shop no longer gives every first-time visitor a `_medusa_cache_id` cookie: a response with Set-Cookie cannot be kept by Cloudflare,
  // and the cookie only tagged shared reads. A visitor who already has one keeps it; everyone else uses the tag "all".
  const cacheId = request.cookies.get("_medusa_cache_id")?.value || "all"
  const pathname = request.nextUrl.pathname

  // a static asset or a file (sitemap.xml, robots.txt, the manifest, images) is served as it is
  if (pathname.includes(".")) return NextResponse.next()

  // the shop's own endpoints for agents are not pages: no country, no region
  if (pathname === "/mcp" || pathname === "/md") return NextResponse.next()

  // an agent asking for Markdown gets the page's text as Markdown (app/md/route.ts); a browser never asks for it
  if (request.method === "GET" && wantsMarkdown(request.headers.get("accept")) && markdownEligible(pathname, PRIVATE_PATHS)) {
    // the page's path travels in a header: a rewrite shows the route handler the original address, not the new query
    const headers = new Headers(request.headers)
    headers.set("x-md-path", pathname + request.nextUrl.search)
    return NextResponse.rewrite(new URL("/md", request.url), { request: { headers } })
  }

  const regionMap = await getRegionMap(cacheId)
  const first = pathname.split("/")[1]?.toLowerCase() ?? ""
  const urlHasCountryCode = !!first && regionMap.has(first)

  // /bd/... is the same page as the plain address: send visitors, links and search engines to the one address
  if (urlHasCountryCode && first === DEFAULT_COUNTRY) {
    const plain = pathname.slice(first.length + 1) || "/"
    return NextResponse.redirect(new URL(`${plain}${request.nextUrl.search}`, request.url), 308)
  }

  // another country in the address (the shop has only one, but the code supports more): serve it, set the cookie on the way
  // (a redirect just to set the cookie would trap crawlers, which keep none, in a loop)
  const countryCode = urlHasCountryCode ? first : await getCountryCode(request, regionMap)
  if (!countryCode) {
    // no valid country code exists (empty regions)
    return new NextResponse("No valid regions configured. Please set up regions with countries in your Medusa Admin.", { status: 500 })
  }

  // the plain address is served from /<country>/..., without the visitor's address changing
  const response = urlHasCountryCode
    ? NextResponse.next()
    : NextResponse.rewrite(new URL(`/${countryCode}${pathname === "/" ? "" : pathname}${request.nextUrl.search}`, request.url))

  // A public page for a visitor with no personal cookie may be kept by Cloudflare for a minute (lib/util/page-cache.ts decides; everything
  // else stays uncached). Browsers still get Next's `private, no-store`: only Cloudflare is told, in its own header. Such a response must
  // carry no Set-Cookie, which is why the cache-id cookie above is gone.
  const cacheControl = pageCacheControl({
    method: request.method,
    pathname,
    search: request.nextUrl.search,
    cookieNames: request.cookies.getAll().map((c) => c.name),
    authorization: request.headers.has("authorization"),
    fetchDest: request.headers.get("sec-fetch-dest"),
  })
  if (cacheControl) response.headers.set(CDN_CACHE_HEADER, cacheControl)
  return response
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|images|assets|png|svg|jpg|jpeg|gif|webp).*)",
  ],
}

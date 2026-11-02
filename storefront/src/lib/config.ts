import { getLocaleHeader } from "@lib/util/get-locale-header"
import Medusa, { FetchArgs, FetchInput } from "@medusajs/js-sdk"
import { headers as nextHeaders } from "next/headers"

// Defaults to standard port for Medusa server
let MEDUSA_BACKEND_URL = "http://localhost:9000"

if (process.env.MEDUSA_BACKEND_URL) {
  MEDUSA_BACKEND_URL = process.env.MEDUSA_BACKEND_URL
}

export const sdk = new Medusa({
  baseUrl: MEDUSA_BACKEND_URL,
  debug: process.env.NODE_ENV === "development",
  publishableKey: process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY,
})

const originalFetch = sdk.client.fetch.bind(sdk.client)

sdk.client.fetch = async <T>(
  input: FetchInput,
  init?: FetchArgs
): Promise<T> => {
  const headers = init?.headers ?? {}
  let localeHeader: Record<string, string | null> | undefined
  try {
    localeHeader = await getLocaleHeader()
    headers["x-medusa-locale"] ??= localeHeader["x-medusa-locale"]
  } catch {}

  // Pass the shopper's IP on, so the backend rate-limits per shopper instead of per storefront server.
  // Writes only: request headers are part of Next's fetch-cache key, so GETs must stay identical for everyone.
  if ((init?.method ?? "GET").toUpperCase() !== "GET") {
    try {
      const incoming = await nextHeaders()
      // behind Cloudflare the real visitor is in cf-connecting-ip; x-forwarded-for then names a Cloudflare edge
      const forwardedFor = incoming.get("cf-connecting-ip") || incoming.get("x-forwarded-for")
      if (forwardedFor) headers["x-forwarded-for"] ??= forwardedFor
    } catch {} // no request in scope (build time, scripts)
  }

  const newHeaders = {
    ...localeHeader,
    ...headers,
  }
  init = {
    ...init,
    headers: newHeaders,
  }
  return originalFetch(input, init)
}

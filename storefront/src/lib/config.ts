import { getLocaleHeader } from "@lib/util/get-locale-header"
import Medusa, { FetchArgs, FetchInput } from "@medusajs/js-sdk"
import { headers as nextHeaders } from "next/headers"
import { timed } from "@lib/util/timing"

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

const send = async <T>(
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
  const method = (init?.method ?? "GET").toUpperCase()
  const read = method === "GET"
  init = {
    ...init,
    headers: newHeaders,
    // A backend that hangs must not hang the page (or a tap on Add) with it. Reads give up after 12 s; writes get longer because
    // completing an order is slow work, and they are never repeated (a second try could place a second order).
    signal: init?.signal ?? AbortSignal.timeout(read ? 12_000 : 45_000),
  }
  if (!read) return originalFetch(input, init)

  // One more try for a read when the connection failed or the server answered 502/503/504 (a restart in progress). Not for 4xx or 500.
  try {
    return await originalFetch(input, init)
  } catch (e: any) {
    const status = e?.status as number | undefined
    // no status = the request never got an answer: retry a dropped connection, but not a timeout (that would double the wait)
    const timedOut = e?.name === "TimeoutError" || e?.name === "AbortError"
    const transient = status === undefined ? !timedOut : [502, 503, 504].includes(status)
    if (!transient) throw e
    await new Promise((r) => setTimeout(r, 400))
    return originalFetch(input, { ...init, signal: AbortSignal.timeout(12_000) })
  }
}

// KC_TIMING=1: one server-log line per backend call (method, path without the query, time). A read the data cache answers shows a few
// milliseconds; a real trip to the backend shows its cost. Off by default and free when off (see lib/util/timing.ts).
sdk.client.fetch = <T>(input: FetchInput, init?: FetchArgs): Promise<T> =>
  timed(`api ${(init?.method ?? "GET").toUpperCase()} ${String(input).split("?")[0]}`, send<T>(input, init))

/**
 * Settings typed into a server's environment by hand. Every one of these used to be compared with `=== "true"`, so `SSLCOMMERZ_LIVE=1`, `True` or
 * a trailing space silently meant "false": the sandbox host with live keys, and online payments failing with nothing to say why. And the base URL
 * overrides that point the gateways at the local mock servers (`SSLCOMMERZ_BASE_URL`, `BKASH_BASE_URL`, `SMS_BASE_URL`, the courier URLs) had no
 * guard, so one copied from a test setup would send a live shop's payments to a mock. Leaf file: `medusa-config.ts` and modules may import it.
 */
const YES = ["true", "1", "yes", "on"]
const NO = ["false", "0", "no", "off", ""]

/** Pure: what a setting says. `recognised` is false for a value that is neither a yes nor a no (a typo). */
export function readFlag(raw: string | undefined | null): { value: boolean; recognised: boolean } {
  const v = String(raw ?? "").trim().toLowerCase()
  if (YES.includes(v)) return { value: true, recognised: true }
  if (NO.includes(v)) return { value: false, recognised: true }
  return { value: false, recognised: false }
}

const warned = new Set<string>()

/** True for true / 1 / yes / on (any case); false for the usual no's; an unrecognised value is false and is reported once, loudly. */
export function flag(name: string, raw: string | undefined | null = process.env[name]): boolean {
  const r = readFlag(raw)
  if (!r.recognised && !warned.has(name)) {
    warned.add(name)
    console.error(`[config] ${name}="${raw}" is not true or false, so it is treated as false. Fix the spelling.`)
  }
  return r.value
}

/** Pure: does this address point at the machine it runs on (a mock server) rather than the real provider? */
export function isLocalUrl(raw: string): boolean {
  try {
    const host = new URL(raw).hostname.toLowerCase().replace(/^\[|\]$/g, "")
    return ["localhost", "127.0.0.1", "::1", "0.0.0.0", "host.docker.internal"].includes(host) || host.endsWith(".localhost") || host.endsWith(".local") || /^127\./.test(host)
  } catch {
    return false
  }
}

/** A provider address override, or `undefined` to use the real one. In production a local address is a leftover from testing: it is ignored, loudly. */
export function realBaseUrl(name: string, raw: string | undefined | null, production = process.env.NODE_ENV === "production"): string | undefined {
  const url = (raw || "").trim()
  if (!url) return undefined
  if (production && isLocalUrl(url)) {
    console.error(`[config] ${name} points at ${url}, a local address (a test mock). It is ignored in production and the real provider is used.`)
    return undefined
  }
  return url
}

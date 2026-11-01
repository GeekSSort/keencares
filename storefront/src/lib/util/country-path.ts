/**
 * The shop sells in one country, so its public addresses have no country code: keencares.com/products/x, not keencares.com/bd/products/x.
 * Inside the app every page still lives under /[countryCode]; proxy.ts rewrites the plain address to /bd/... and sends a visitor who
 * arrives on /bd/... to the plain one. These two functions are the only place that knows the rule. Pure: nothing is imported.
 */
export const DEFAULT_COUNTRY = (process.env.NEXT_PUBLIC_DEFAULT_REGION || "bd").toLowerCase()

/** The address a visitor sees for a path inside a country: "/products/x" stays "/products/x" in the default country. */
export function publicPath(countryCode: string, path: string, defaultCountry: string = DEFAULT_COUNTRY): string {
  if (countryCode.toLowerCase() === defaultCountry) return path === "" ? "/" : path
  return `/${countryCode}${path}`
}

/** The path inside the country, from the address bar's path, whichever form it has: "" for the home page, "/store" for the store. */
export function relPath(pathname: string, countryCode: string): string {
  const prefix = `/${countryCode}`
  const rest = pathname === prefix || pathname.startsWith(`${prefix}/`) ? pathname.slice(prefix.length) : pathname
  return rest.replace(/\/$/, "")
}

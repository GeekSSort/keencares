import { cookies as nextCookies } from "next/headers"

/** The shopper's locale cookie, or null (also when no request is in scope: build time, scripts). */
export async function getLocale(): Promise<string | null> {
  try {
    return (await nextCookies()).get("_medusa_locale")?.value ?? null
  } catch {
    return null
  }
}

export async function getLocaleHeader() {
  return { "x-medusa-locale": await getLocale() } as const
}

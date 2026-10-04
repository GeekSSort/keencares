import "server-only"
import { cookies } from "next/headers"
import { cache } from "react"
import { asLang, Lang, LANG_COOKIE, makeT } from "."

/** The shopper's language, from the cookie. Read once per request. */
export const getLang = cache(async (): Promise<Lang> => {
  try {
    return asLang((await cookies()).get(LANG_COOKIE)?.value)
  } catch {
    return "en" // no request (build time)
  }
})

export const getT = async () => makeT(await getLang())

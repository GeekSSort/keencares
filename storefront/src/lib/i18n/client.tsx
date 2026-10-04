"use client"

import { createContext, useContext, useMemo } from "react"
import { Lang, makeT } from "."

const LangContext = createContext<Lang>("en")

/** Mounted once in the root layout with the language the server read from the cookie. */
export function LangProvider({ lang, children }: { lang: Lang; children: React.ReactNode }) {
  return <LangContext.Provider value={lang}>{children}</LangContext.Provider>
}

export const useLang = () => useContext(LangContext)

export const useT = () => {
  const lang = useLang()
  return useMemo(() => makeT(lang), [lang])
}

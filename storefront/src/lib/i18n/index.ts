/**
 * Bangla / English switch. The shopper picks one language and the whole interface shows in it
 * (never both side by side). No library: text is written where it is used, as t("English", "বাংলা").
 *
 *   server component / server action:  const t = await getT()   from "@lib/i18n/server"
 *   client component:                  const t = useT()         from "@lib/i18n/client"
 *
 * Product names, descriptions and anything else typed in the admin stay as entered.
 */
export type Lang = "en" | "bn"

/** Readable cookie (not httpOnly): the toggle writes it in the browser, the server reads it to render. */
export const LANG_COOKIE = "kc_lang"

export const asLang = (v?: string | null): Lang => (v === "bn" ? "bn" : "en")

export type T = <V>(en: V, bn: V) => V

export const makeT =
  (lang: Lang): T =>
  (en, bn) =>
    lang === "bn" ? bn : en

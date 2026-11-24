/** Text the owner can reword in the admin (Settings > Store > Product page): one text in English and Bangla, where an empty one means "use the standard wording". */
export type Pair = { en: string; bn: string }

/** The text in the shopper's language; the other language stands in when this one is empty; "" when both are (then the caller uses its standard wording). */
export const pick = (p: Pair | null | undefined, lang: "en" | "bn"): string => (lang === "bn" ? p?.bn || p?.en : p?.en || p?.bn) || ""

/** Fills `{name}` places in a text; a name that is not given stays as typed, so a typo shows up instead of vanishing. */
export const fill = (text: string, vars: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m))

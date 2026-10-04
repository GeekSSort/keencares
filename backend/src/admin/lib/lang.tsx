import { useSyncExternalStore } from "react"
import { sdk } from "./sdk"

/**
 * The language of the shop's own admin screens: English or Bangla, one at a time. The owner picks it in
 * Settings > Store ("Language of the shop screens"); it is kept on the store (metadata.kc_lang), so every login
 * on every computer sees the same. A copy in localStorage makes the right language show at once on the next visit.
 */
export type Lang = "en" | "bn"
const KEY = "kc-lang"
let lang: Lang = (typeof localStorage !== "undefined" && localStorage.getItem(KEY) === "bn") ? "bn" : "en"
let storeId: string | null = null
let asked = false
const listeners = new Set<() => void>()
const apply = (next: Lang) => {
  if (next === lang) return
  lang = next
  try { localStorage.setItem(KEY, next) } catch { /* private mode: the choice still holds for this visit */ }
  listeners.forEach((l) => l())
}
const load = () => {
  if (asked) return
  asked = true
  sdk.client.fetch<{ stores: { id: string; metadata?: Record<string, any> | null }[] }>("/admin/stores", { query: { limit: 1, fields: "id,metadata" } })
    .then((r) => { storeId = r.stores[0]?.id || null; apply(r.stores[0]?.metadata?.kc_lang === "bn" ? "bn" : "en") })
    .catch(() => { asked = false })
}

export function useLang(): Lang {
  load()
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l) }, () => lang)
}

/** Saves the language for the whole shop. Owner only: a cashier's login cannot change store settings. */
export async function saveLang(next: Lang) {
  const { stores } = await sdk.client.fetch<{ stores: { id: string; metadata?: Record<string, any> | null }[] }>("/admin/stores", { query: { limit: 1, fields: "id,metadata" } })
  const store = stores[0]
  await sdk.client.fetch(`/admin/stores/${storeId || store.id}`, { method: "POST", body: { metadata: { ...(store.metadata || {}), kc_lang: next } } })
  apply(next)
}

/** One piece of text in the chosen language. `<T en="Return" bn="ফেরত" />` */
export const T = ({ en, bn }: { en: string; bn: string }) => {
  const l = useLang()
  return l === "bn" ? <span lang="bn">{bn}</span> : <>{en}</>
}
/** The same for places that need a string (placeholders, labels read out by screen readers). */
export const useT = () => { const l = useLang(); return (en: string, bn: string) => (l === "bn" ? bn : en) }

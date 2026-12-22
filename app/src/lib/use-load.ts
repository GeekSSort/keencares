import AsyncStorage from '@react-native-async-storage/async-storage'
import { useEffect, useState } from 'react'

/** Runs an async loader. `key` says when its inputs changed; `reload` runs it again. The last result stays visible while the next one loads. */
const memo = new Map<string, { t: number; d: unknown }>()
const FRESH_MS = 5 * 60_000
/** What is saved on the phone: `{ t, d }` (when, and the data). An older save that is just the data counts as stale (t = 0). */
const entryOf = (raw: string | null) => {
  if (!raw) return undefined
  try { const v = JSON.parse(raw); return v && typeof v === 'object' && typeof v.t === 'number' && 'd' in v ? (v as { t: number; d: unknown }) : { t: 0, d: v } } catch { return undefined }
}
/**
 * Runs `fn` when the screen opens or `key` changes. With `ns`, public catalogue data is also kept (in memory and on the
 * phone): the next visit paints that at once, with no skeleton. A copy younger than `ttl` (5 minutes) is not asked for again
 * at all; an older one is replaced quietly when the fresh answer arrives. `reload()` always asks. Never use `ns` for a
 * customer's own data.
 */
export function useLoad<D>(fn: () => Promise<D>, key = '', ns?: string, ttl = FRESH_MS) {
  const [tick, setTick] = useState(0)
  const id = `${key}:${tick}`
  const ck = ns ? `kc-cache:${ns}:${key}` : undefined
  const [res, setRes] = useState<{ id: string; data?: D; error?: string; cached?: boolean }>(() => { const e = ck ? memo.get(ck) : undefined; return e ? { id: '', data: e.d as D, cached: true } : { id: '' } })
  useEffect(() => {
    let live = true
    const load = () => fn().then(
      (data) => { if (ck) { const e = { t: Date.now(), d: data }; memo.set(ck, e); AsyncStorage.setItem(ck, JSON.stringify(e)).catch(() => {}) } if (live) setRes({ id, data }) },
      (e) => live && setRes((r) => ({ id, data: r.data, error: r.cached ? undefined : e.message })),
    )
    if (!ck) { load(); return () => { live = false } }
    const saved = memo.has(ck) ? Promise.resolve(memo.get(ck)) : AsyncStorage.getItem(ck).then(entryOf).catch(() => undefined)
    saved.then((e) => {
      if (!live) return
      if (e) { memo.set(ck, e); setRes((r) => (r.id === id ? r : { ...r, data: e.d as D, cached: true })) }
      if (e && tick === 0 && Date.now() - e.t < ttl) return // fresh enough, and nobody asked to reload: no request
      load()
    })
    return () => { live = false }
    // fn is a new function on every render; id carries what it depends on
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
  const loading = res.id !== id && !(res.cached && res.data !== undefined)
  return { data: res.data, error: loading ? undefined : res.error, loading, reload: () => setTick((t) => t + 1) }
}

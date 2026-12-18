/**
 * The same press arriving twice saves once. A screen sends a key made for what is on it; a second request with that key (a double
 * press, Enter held down, a retry after a lost answer) gets the first one's result instead of saving again. A failed save is forgotten,
 * so it can be tried again. In memory, like the other locks here: one server.
 */
const done = new Map<string, { at: number; result: Promise<unknown> }>()
const KEEP_MS = 10 * 60_000

export function onceByKey<T>(key: string | null | undefined, work: () => Promise<T>, now = Date.now()): Promise<{ value: T; again: boolean }> {
  if (!key) return work().then((value) => ({ value, again: false }))
  for (const [k, v] of done) if (now - v.at > KEEP_MS) done.delete(k)
  const seen = done.get(key)
  if (seen) return (seen.result as Promise<T>).then((value) => ({ value, again: true }))
  const result = work()
  done.set(key, { at: now, result })
  result.catch(() => done.delete(key))
  return result.then((value) => ({ value, again: false }))
}

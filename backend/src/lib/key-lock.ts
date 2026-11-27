/**
 * One piece of work at a time per key. Work with the same key runs one after another, in the order it was asked; other keys are not held up.
 * An earlier failure does not stop the next piece of work, and its error stays with its own caller. In memory: right for the single server the shop
 * runs on (it is not safe across two servers). The same idea as `withOrderLock` in `lib/order-lifecycle.ts`, for things that are not orders:
 * one product's stock, one purchase, one write-off, one sale key. Leaf file.
 */
const tails = new Map<string, Promise<unknown>>()

export function withKeyLock<T>(key: string, work: () => Promise<T>): Promise<T> {
  const before = tails.get(key) ?? Promise.resolve()
  const run = before.then(work)
  const tail = run.then(() => undefined, () => undefined)
  tails.set(key, tail)
  void tail.then(() => {
    if (tails.get(key) === tail) tails.delete(key)
  })
  return run
}

/** For tests: how many keys have work queued. */
export const keysLocked = () => tails.size

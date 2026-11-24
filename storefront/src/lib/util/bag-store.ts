"use client"

import { useLayoutEffect, useRef, useSyncExternalStore } from "react"

/**
 * The bag count in the header, the phone's tab bar and the product page's top bar comes from the server, so it used to change only
 * after the whole round trip (the add, then the page's data again): a second or more on a phone. This keeps the difference the
 * shopper has already asked for, so every count moves the moment they tap.
 *
 *   inflight   asked for, the server has not answered yet
 *   confirmed  the server said yes, but the page's own data (and its new count) has not arrived yet; cleared when the count the
 *              server renders changes, or after 2.5 s at the latest
 *
 * A failed action takes its part back out at once, so the count never stays wrong. `useBagCount(serverCount)` is what a counter shows.
 */
let inflight = 0
let confirmed = 0
let extra = 0
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

const publish = () => {
  extra = inflight + confirmed
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

/** Runs `work` (a bag action) with the count already moved by `delta` (negative for a removal); undone if `work` throws. */
export async function trackBag<T>(delta: number, work: () => Promise<T>): Promise<T> {
  inflight += delta
  publish()
  try {
    const result = await work()
    inflight -= delta
    confirmed += delta
    publish()
    clearTimeout(timer)
    timer = setTimeout(() => {
      confirmed = 0
      publish()
    }, 2500)
    return result
  } catch (e) {
    inflight -= delta
    publish()
    throw e
  }
}

/** The count to show: what the server rendered plus what the shopper has already asked for. */
export function useBagCount(serverCount: number): number {
  const add = useSyncExternalStore(subscribe, () => extra, () => 0)
  const seen = useRef(serverCount)
  // the server's own count moved: it now includes the confirmed adds, so stop adding them on top (before the screen is painted)
  useLayoutEffect(() => {
    if (seen.current !== serverCount) {
      seen.current = serverCount
      if (confirmed) {
        confirmed = 0
        publish()
      }
    }
  }, [serverCount])
  return Math.max(0, serverCount + add)
}

"use client"

import type { HttpTypes } from "@medusajs/types"
import { useLayoutEffect, useRef, useSyncExternalStore } from "react"

/**
 * The bag count in the header, the phone's tab bar and the product page's top bar comes from the server when a page is drawn. Cart
 * actions no longer redraw the page (that took about a second each), so this keeps the difference the shopper has made since:
 *
 *   inflight   asked for, the server has not answered yet
 *   confirmed  the server said yes; stays until a page drawn by the server brings its own, newer count (a navigation, a refresh)
 *
 * A failed action takes its part back out at once, so the count never stays wrong. `useBagCount(serverCount)` is what a counter shows.
 * `version` goes up with every confirmed change, so the bag drawer knows its lines are out of date and fetches them when it opens.
 */
let inflight = 0
let confirmed = 0
let extra = 0
let version = 0
// adds only (a card's Add, the product page, Bought together; not the Bag page's own stepper or Remove): how many are on their way. The drawer and the
// Bag page's loading screen say "Adding to your bag..." while one is, because the lines they show are the ones from before it (#305).
let addsInflight = 0
// the cart an Add's own answer carried (it asks for the whole cart back), with the `version` it made: while that is still the newest version, the
// bag drawer shows it as it is and does not fetch the lines again (a second trip to the server)
let addedCart: { cart: HttpTypes.StoreCart; version: number } | null = null
const listeners = new Set<() => void>()

const publish = () => {
  extra = inflight + confirmed
  listeners.forEach((l) => l())
}
const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => void listeners.delete(l)
}

/**
 * Runs `work` (a bag action) with the count already moved by `delta` (negative for a removal); undone if `work` throws.
 * `own: true` = the bag drawer made this change itself and already shows the new lines, so it is not marked as out of date.
 */
export async function trackBag<T>(delta: number, work: () => Promise<T>, opts: { own?: boolean; kind?: "add" } = {}): Promise<T> {
  const isAdd = opts.kind === "add"
  inflight += delta
  if (isAdd) addsInflight++
  publish()
  try {
    const result = await work()
    inflight -= delta
    confirmed += delta
    if (!opts.own) version++
    if (isAdd) {
      addsInflight--
      const cart = (result as { cart?: HttpTypes.StoreCart | null } | undefined)?.cart
      if (cart) addedCart = { cart, version }
    }
    publish()
    return result
  } catch (e) {
    inflight -= delta
    if (isAdd) addsInflight--
    publish()
    throw e
  }
}

/** The count to show: what the server drew plus what the shopper has changed since. */
export function useBagCount(serverCount: number): number {
  const add = useSyncExternalStore(subscribe, () => extra, () => 0)
  const seen = useRef(serverCount)
  // a page drawn by the server brought a different count: it already includes what was confirmed, so stop adding it on top (before paint)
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

/**
 * The newest copy of the bag's lines the browser has: the bag drawer keeps it fresh (it fetches again a moment after something is added,
 * and settles it after every change it makes itself). The Bag page's loading screen draws these lines at once, while the server draws
 * the real page, instead of a blank skeleton. `undefined` = nothing known yet (a first visit), `null` = known to be empty.
 */
let knownCart: HttpTypes.StoreCart | null | undefined
export const setKnownCart = (c: HttpTypes.StoreCart | null | undefined) => {
  knownCart = c
  listeners.forEach((l) => l())
}
export function useKnownCart(): HttpTypes.StoreCart | null | undefined {
  return useSyncExternalStore(subscribe, () => knownCart, () => undefined)
}

/** The cart the newest Add answered with, when nothing has changed the bag since (else `null`: the lines must be fetched). */
export const cartFromAdd = () => (addedCart && addedCart.version === version ? addedCart.cart : null)

/** The version right now, for code that is not a component. */
export const bagVersionNow = () => version

/** Goes up whenever a bag action succeeded elsewhere: the bag drawer compares it with the version of the lines it shows. */
export function useBagVersion(): number {
  return useSyncExternalStore(subscribe, () => version, () => 0)
}

/** True while an add to the bag is on its way (the add takes 2 to 3 seconds on the live shop, where the server is about 210 ms from the shopper). */
export function useBagAdding(): boolean {
  return useSyncExternalStore(subscribe, () => addsInflight > 0, () => false)
}


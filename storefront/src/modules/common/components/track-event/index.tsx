"use client"

import { useEffect } from "react"
import type { EventName, Events, UserData } from "@lib/tracking/events"
import { once, rememberUser, setCustomer, track, trackPurchase } from "@lib/tracking/track"

/**
 * Sends one event when the page it sits on is shown; the payload is worked out on the server (lib/tracking/item.ts). With `onceKey`,
 * never twice in this browser for that key (a reloaded thank-you page); `local` keeps the key across visits.
 */
export default function TrackEvent<K extends EventName>({ name, payload, eventId, onceKey, local }: { name: K; payload: Events[K]; eventId?: string; onceKey?: string; local?: boolean }) {
  useEffect(() => {
    // a tick later, and called off on unmount: React's development mode runs an effect twice and would send it twice
    const t = setTimeout(() => {
      if (onceKey && !once(onceKey, local ? "local" : "session")) return
      track(name, payload, eventId)
    }, 0)
    return () => clearTimeout(t)
  }, [name, eventId, onceKey]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/** The order-placed page's purchase (see trackPurchase). */
export function TrackPurchase(props: Parameters<typeof trackPurchase>[0]) {
  useEffect(() => {
    const t = setTimeout(() => trackPurchase(props), 0)
    return () => clearTimeout(t)
  }, [props.eventId]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

/** The signed-in shopper, for the tags: GA4's user_id and the Pixel's advanced matching (plain values; the Pixel hashes them itself).
 * Drawn by the header's account link once it knows who is signed in. */
export function TrackIdentity({ id, user }: { id?: string; user?: UserData }) {
  useEffect(() => {
    setCustomer(id)
    if (id && user) rememberUser(user)
  }, [id]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}

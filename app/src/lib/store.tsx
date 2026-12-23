import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Haptics from 'expo-haptics'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { ShopError, api, getRegion, setToken, whenSignInExpires } from './api'

const CART = 'kc-cart-id'
const COPY = 'kc-cart-copy' // the bag as last seen, shown while the shop is asked for it
const TOKEN = 'kc-token'

type Shop = {
  ready: boolean
  cart: any | null
  count: number
  add: (variantId: string, quantity?: number) => Promise<void>
  setQty: (lineId: string, quantity: number) => Promise<void>
  setCart: (cart: any) => void
  reload: () => Promise<void>
  reset: () => Promise<void>
  signedIn: boolean
  signIn: (token: string) => Promise<void>
  signOut: () => Promise<void>
}
/** The bag being made right now, so several quick taps before the first answer all go into one bag. */
let making: Promise<string> | null = null
const Ctx = createContext<Shop | null>(null)
export const useShop = () => useContext(Ctx)!

/** The bag and the signed-in customer, kept across app launches. */
export function ShopProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [cart, setCart] = useState<any | null>(null)
  const [signedIn, setSignedIn] = useState(false)
  // pieces tapped into the bag whose answer has not come back yet: the count rises at once, the server's cart replaces it
  const [pending, setPending] = useState(0)

  const reload = useCallback(async () => {
    const id = await AsyncStorage.getItem(CART)
    if (!id) return setCart(null)
    try {
      const { cart } = await api(`/store/carts/${id}`)
      if (!cart.completed_at) return setCart(cart)
    } catch (e) {
      // only "there is no such bag" ends it. No connection or a busy shop says nothing about the bag: keep it, or opening the app at a bad moment empties it
      if (!(e instanceof ShopError && e.status === 404)) return
    }
    await AsyncStorage.removeItem(CART) // expired or already ordered: start a fresh bag next time
    setCart(null)
  }, [])

  // the server no longer accepts the saved sign-in: forget it, so the You tab offers Sign in again
  useEffect(() => {
    whenSignInExpires(() => { setToken(null); setSignedIn(false); AsyncStorage.removeItem(TOKEN).catch(() => {}) })
    return () => whenSignInExpires(null)
  }, [])

  useEffect(() => {
    ;(async () => {
      const t = await AsyncStorage.getItem(TOKEN)
      if (t) { setToken(t); setSignedIn(true) }
      const [id, copy] = await Promise.all([AsyncStorage.getItem(CART), AsyncStorage.getItem(COPY)])
      try { const c = copy && JSON.parse(copy); if (c && c.id === id) setCart(c) } catch {}
      await reload()
      setReady(true)
    })()
  }, [reload])

  useEffect(() => {
    if (ready) (cart ? AsyncStorage.setItem(COPY, JSON.stringify(cart)) : AsyncStorage.removeItem(COPY)).catch(() => {})
  }, [cart, ready])

  const value = useMemo<Shop>(() => {
    const ensure = () => (making ??= (async () => {
      // asked from the phone's memory, not only from this render: "Order again" adds several products in a row
      const saved = cart?.id ?? await AsyncStorage.getItem(CART)
      if (saved) return saved as string
      const { id } = await getRegion()
      const { cart: made } = await api('/store/carts', { body: { region_id: id } })
      await AsyncStorage.setItem(CART, made.id)
      return made.id as string
    })().finally(() => { making = null }))
    return {
      ready, cart, signedIn, setCart, reload,
      count: (cart?.items || []).reduce((n: number, i: any) => n + Number(i.quantity), 0) + pending,
      add: async (variantId, quantity = 1) => {
        setPending((p) => p + quantity)
        try {
          const id = await ensure()
          const res = await api(`/store/carts/${id}/line-items`, { body: { variant_id: variantId, quantity } })
          setCart(res.cart)
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
        } finally { setPending((p) => p - quantity) } // on success the real cart already holds it; on failure the count falls back
      },
      setQty: async (lineId, quantity) => {
        if (!cart) return
        const before = cart
        // the line changes at once; the server's answer (with the real totals) replaces it, and a failure puts it back
        setCart({ ...cart, items: cart.items.flatMap((i: any) => (i.id !== lineId ? [i] : quantity > 0 ? [{ ...i, quantity }] : [])) })
        try {
          const res = quantity > 0
            ? await api(`/store/carts/${cart.id}/line-items/${lineId}`, { body: { quantity } })
            : await api(`/store/carts/${cart.id}/line-items/${lineId}`, { method: 'DELETE' })
          setCart(res.cart || res.parent)
          Haptics.selectionAsync()
        } catch (e) { setCart(before); throw e }
      },
      reset: async () => { await AsyncStorage.removeItem(CART); setCart(null) },
      signIn: async (t) => {
        await AsyncStorage.setItem(TOKEN, t)
        setToken(t)
        setSignedIn(true)
        // a bag started before signing in now belongs to the account, so its order shows up on the shelf
        // (the website does the same). Signing in must not fail because of the bag.
        if (cart) await api(`/store/carts/${cart.id}/customer`, { method: 'POST' }).then((r) => r.cart && setCart(r.cart), () => {})
      },
      signOut: async () => { await AsyncStorage.removeItem(TOKEN); setToken(null); setSignedIn(false) },
    }
  }, [ready, cart, signedIn, reload, pending])

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

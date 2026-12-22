import { router } from 'expo-router'
import { useState } from 'react'
import { say } from '@/components/toast'
import type { Tracked } from '@/components/timeline'
import { api } from './api'
import { useShop } from './store'
import { useLoad } from './use-load'

const DAY = 86_400_000
const over = (o: any) => o.status === 'canceled' || ['delivered', 'canceled'].includes(o.fulfillment_status)
/** The newest order still on its way. One older than three weeks is not "on its way" any more, whatever its status says. */
export const currentOrder = (orders: any[], now = Date.now()) => orders.find((o) => !over(o) && now - +new Date(o.created_at) < 21 * DAY) ?? null

/** Where an order is, from the tracking route (it needs the order number and the phone it was ordered with). Null when it cannot say. */
export const useProgress = (o?: { display_id?: number; shipping_address?: { phone?: string } | null } | null) => useLoad<Tracked | null>(
  () => (o?.display_id && o.shipping_address?.phone ? api<{ order: Tracked }>('/store/kc/track', { body: { phone: o.shipping_address.phone, order: o.display_id } }).then((r) => r.order) : Promise.resolve(null)),
  String(o?.display_id ?? ''),
)

/** Puts everything of an old order in the bag again and opens the bag; what cannot be bought any more is said, not silently left out. */
export function useOrderAgain() {
  const { add } = useShop()
  const [busy, setBusy] = useState('')
  const again = async (o: any) => {
    const items: any[] = (o.items || []).filter((i: any) => i.variant_id)
    setBusy(o.id)
    let missed = 0
    for (const i of items) { try { await add(i.variant_id, Number(i.quantity) || 1) } catch { missed++ } }
    setBusy('')
    if (items.length && missed === items.length) return say({ text: 'None of these can be ordered now', bad: true })
    if (missed || !items.length) say({ text: missed === 1 ? 'One product is not sold any more' : `${missed} products are not sold any more`, bad: true })
    router.navigate('/bag')
  }
  return { busy, again }
}

export const dateOf = (iso: string, year = true) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' as const } : {}) })
export const openOrder = (id: string) => router.push({ pathname: '/orders/[id]', params: { id } })

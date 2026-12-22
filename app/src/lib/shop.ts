import { useEffect, useState } from 'react'
import { Linking } from 'react-native'
import { SITE, api } from './api'

/** What the owner sets on Shop settings: delivery charges, and how to reach the shop. Read once a visit; a failure is asked again next time. */
export type Delivery = { inside_fee: number; outside_fee: number; free_over: number }
export type Contact = { phone: string; whatsapp: string; hours: string }
/** What the website prints until the owner types something else (`SHOP_BASE`, storefront/src/lib/site.ts). No WhatsApp number there, so no WhatsApp button until one is saved. */
const BASE_CONTACT: Contact = { phone: '+8801621020044', whatsapp: '', hours: '9 AM to 9 PM, every day' }

function once<D>(load: () => Promise<D>) {
  let p: Promise<D | null> | null = null
  return () => (p ??= load().catch(() => { p = null; return null }))
}
export const getDelivery = once(() => api<{ delivery: Delivery }>('/store/kc/delivery').then((r) => r.delivery))
const askContact = once(() => api<{ shop_details: { phone?: string; whatsapp?: string; hours_en?: string } }>('/store/kc/shop-details').then(({ shop_details: d }): Contact => ({
  phone: d.phone || BASE_CONTACT.phone, whatsapp: d.whatsapp || BASE_CONTACT.whatsapp, hours: d.hours_en || BASE_CONTACT.hours,
})))
export const getContact = () => askContact().then((c) => c ?? BASE_CONTACT)

function useOnce<D>(get: () => Promise<D | null>) {
  const [v, set] = useState<D | null>(null)
  useEffect(() => { let live = true; get().then((x) => live && set(x)); return () => { live = false } }, [get])
  return v
}
export const useDelivery = () => useOnce(getDelivery)
export const useContact = () => useOnce<Contact>(getContact) ?? BASE_CONTACT

export const callShop = async () => { const c = await getContact(); Linking.openURL(`tel:${c.phone.replace(/[^\d+]/g, '')}`).catch(() => {}) }
/** WhatsApp when the shop has a number for it, else the website's contact form. */
export const messageShop = async (text = '') => {
  const d = (await getContact()).whatsapp.replace(/\D/g, '').replace(/^0(?=1)/, '880')
  Linking.openURL(d ? `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ''}` : `${SITE}/contact`).catch(() => {})
}

/** The website's delivery days (`SITE.delivery`, storefront/src/lib/site.ts). */
const DAYS = { inside: [1, 2], outside: [5, 7] } as const
/** "23 to 24 Dec": when an order placed now arrives, in Dhaka's days; after 5 pm it leaves the next day (the website's `arrival`). */
export function arrival(where: keyof typeof DAYS, now = Date.now()) {
  const d = new Date(now + 6 * 3_600_000) // Dhaka is UTC+6 all year: read the UTC parts of the shifted time
  const start = d.getUTCHours() >= 17 ? 1 : 0
  const at = (n: number) => new Date(d.getTime() + (start + n) * 86_400_000)
  const month = (x: Date) => ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][x.getUTCMonth()]
  const [a, b] = DAYS[where].map(at)
  return month(a) === month(b) ? `${a.getUTCDate()} to ${b.getUTCDate()} ${month(b)}` : `${a.getUTCDate()} ${month(a)} to ${b.getUTCDate()} ${month(b)}`
}
if (__DEV__) {
  console.assert(arrival('inside', Date.UTC(2026, 11, 22, 4)) === '23 to 24 Dec', '[arrival] a morning order is wrong')
  console.assert(arrival('outside', Date.UTC(2026, 11, 25, 12)) === '31 Dec to 2 Jan', '[arrival] an evening order is wrong')
}

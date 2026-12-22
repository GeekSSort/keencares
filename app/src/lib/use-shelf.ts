import { FIELDS, api, listProducts } from './api'
import { shelfFrom, type ShelfItem } from './shelf'
import { useShop } from './store'
import { useLoad } from './use-load'

/** The signed-in customer's newest 30 orders and what they put on the shelf. Signed out: both empty. Reads again when a bag was ordered. */
export function useShelf() {
  const { signedIn, cart } = useShop()
  return useLoad(async () => {
    if (!signedIn) return { items: [] as ShelfItem[], orders: [] as any[] }
    const { orders } = await api<{ orders: any[] }>('/store/orders?limit=30&order=-created_at&fields=id,display_id,created_at,status,fulfillment_status,total,*items,*shipping_address')
    const ids = [...new Set(orders.flatMap((o) => (o.items || []).map((i: any) => i.product_id as string)).filter(Boolean))]
    const products = ids.length ? (await listProducts({ id: ids, limit: 100 }, FIELDS)).products : []
    return { items: shelfFrom(orders, products), orders }
  }, `${signedIn}:${cart ? 'bag' : ''}`)
}

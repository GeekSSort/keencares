import { View } from 'react-native'
import { Icon } from '@/components/icon'
import { T } from '@/components/ui'
import { freeDeliveryBase, taka } from '@/lib/api'
import { useDelivery } from '@/lib/shop'
import { C, R, TINT } from '@/lib/theme'

/** How far a bag is from free delivery, in the amount the owner set. Nothing when the shop has no free delivery. */
export function FreeDelivery({ cart }: { cart: any }) {
  const over = useDelivery()?.free_over || 0
  const base = freeDeliveryBase(cart)
  if (!(over > 0) || !cart?.items?.length) return null
  const free = base >= over
  return (
    <View style={{ borderRadius: R.lg, backgroundColor: TINT.mint.bg, paddingVertical: 14, paddingHorizontal: 16, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><Icon name={free ? 'check' : 'truck'} size={21} color={C.green} /><T bold style={{ flex: 1 }}>{free ? 'Delivery is free' : `${taka(over - base)} more for free delivery`}</T></View>
      <View style={{ height: 10, borderRadius: 5, backgroundColor: C.card }}><View style={{ height: 10, borderRadius: 5, backgroundColor: C.green, width: `${Math.max(4, Math.min(100, Math.round((base / over) * 100)))}%` }} /></View>
    </View>
  )
}

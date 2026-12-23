import { Pressable, View } from 'react-native'
import { Icon } from '@/components/icon'
import { Progress, stageWords, stepOf } from '@/components/timeline'
import { H, T, tabular } from '@/components/ui'
import { taka } from '@/lib/api'
import { openOrder, useProgress } from '@/lib/orders'
import { INSIDE_DHAKA } from '@/lib/districts'
import { arrival } from '@/lib/shop'
import { C } from '@/lib/theme'

/** When an order should arrive, counted from the day it was made. */
export const arrives = (o: any) => arrival(o.shipping_address?.city === INSIDE_DHAKA ? 'inside' : 'outside', +new Date(o.created_at))

/** The order that is on its way: where it is, when it comes, what to keep ready. Opens the order. */
export function CurrentOrder({ order, light }: { order: any; light?: boolean }) {
  const t = useProgress(order).data
  // until the tracking answers, what the order itself says
  const at = t ? stepOf(t) : ['shipped', 'partially_shipped', 'fulfilled'].includes(order.fulfillment_status) ? 2 : 0
  const words = t ? stageWords(t) : at === 2 ? 'On its way to you' : 'We have your order'
  const fg = light ? C.deep : '#FFFFFF'
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Order ${order.display_id}. ${words}. See it.`} onPress={() => openOrder(order.id)}
      style={({ pressed }) => [{ borderRadius: 28, paddingHorizontal: 16, paddingTop: 18, paddingBottom: 20, gap: 22, backgroundColor: light ? C.card : C.deep, opacity: pressed ? 0.85 : 1 }, light && { boxShadow: '0px 14px 30px rgba(14,40,26,0.1)', borderWidth: 1, borderColor: C.line }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 4 }}>
        <View style={{ flex: 1, gap: 5 }}><H size={28} color={fg}>{words}</H><T size="s" color={light ? C.muted : C.onDeep}>#{order.display_id}{t?.cancelled || at === 3 ? '' : `, arrives ${arrives(order)}`}</T></View>
        {light ? <H size={26} color={C.ink} style={tabular}>{taka(order.total)}</H> : <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }}><Icon name="arrow-right" size={19} /></View>}
      </View>
      {!t?.cancelled && <Progress at={at} dark={!light} />}
    </Pressable>
  )
}

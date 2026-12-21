import { Stack, router, useLocalSearchParams } from 'expo-router'
import { Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Timeline, type Tracked } from '@/components/timeline'
import { Block, Btn, Niche, Notice, ScreenStatusBar, Skeleton, T, useLoad } from '@/components/ui'
import { api, retrieveOrder, shelfSubtotal, taka } from '@/lib/api'
import { C, M, R, S } from '@/lib/theme'

/**
 * One of the customer's orders, opened from "Your orders": where it is now (the same timeline as Track an order), what was in
 * it and what it came to. The "Order placed" screen (`order/[id]`) is only for the moment an order is made.
 */
export default function OrderDetails() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const insets = useSafeAreaInsets()
  const order = useLoad(() => retrieveOrder(String(id)), String(id))
  const o = order.data
  // the progress comes from the tracking route, which needs the order number and the phone it was ordered with
  const progress = useLoad<Tracked | null>(
    () => (o?.display_id && o.shipping_address?.phone ? api<{ order: Tracked }>('/store/kc/track', { body: { phone: o.shipping_address.phone, order: o.display_id } }).then((r) => r.order) : Promise.resolve(null)),
    `${o?.display_id ?? ''}`,
  )
  const title = o ? `Order #${o.display_id}` : 'Order'
  const head = <><ScreenStatusBar style="dark" /><Stack.Screen options={{ title }} /></>

  if (order.loading && !o) return <View style={{ padding: M, gap: S.lg }}>{head}<Skeleton height={28} width="60%" /><Skeleton height={120} radius={R.lg} /><Skeleton height={160} radius={R.lg} /></View>
  if (order.error || !o) return <View style={{ flex: 1 }}>{head}<Notice icon="cloud-offline-outline" title="Could not load this order" body={order.error}><Btn title="Try again" onPress={order.reload} /></Notice></View>

  const a = o.shipping_address || {}
  const row = (name: string, value: string, strong = false) => (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: S.md }}>
      <T bold={strong} dim={!strong} style={{ flex: 1 }}>{name}</T>
      <T bold size={strong ? 'h' : 'b'} style={{ fontVariant: ['tabular-nums'] }}>{value}</T>
    </View>
  )
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: M, paddingTop: S.sm, paddingBottom: insets.bottom + S.xxl, gap: S.xl }}>
      {head}
      <T dim>Ordered {new Date(o.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</T>
      <Block style={{ padding: S.lg }}>
        {progress.data ? <Timeline order={progress.data} summary={false} /> : progress.loading ? <View style={{ gap: S.md }}><Skeleton width="55%" /><Skeleton /><Skeleton /></View> : <T dim>The progress of this order cannot be shown right now.</T>}
      </Block>

      <View style={{ gap: S.md }}>
        <T size="t" heavy>What you ordered</T>
        {(o.items || []).map((i: any) => (
          <Pressable key={i.id} accessibilityRole="button" disabled={!i.product_handle} onPress={() => router.push({ pathname: '/product/[handle]', params: { handle: i.product_handle } })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
            <Niche source={i.thumbnail} w={128} style={{ width: 52, height: 66 }} />
            <View style={{ flex: 1 }}>
              <T bold numberOfLines={2}>{i.product_title || i.title}</T>
              <T dim size="s" style={{ fontVariant: ['tabular-nums'] }}>{i.quantity} × {taka(i.unit_price)}</T>
            </View>
            <T heavy style={{ fontVariant: ['tabular-nums'] }}>{taka(Number(i.unit_price) * Number(i.quantity))}</T>
          </Pressable>
        ))}
      </View>

      <Block style={{ padding: S.lg, gap: S.md }}>
        {row('Items', taka(shelfSubtotal(o)))}
        {Number(o.discount_total) > 0 && row('Discount', `−${taka(o.discount_total)}`)}
        {row('Delivery', Number(o.shipping_total) ? taka(o.shipping_total) : 'Free')}
        <View style={{ height: 0.5, backgroundColor: C.line }} />
        {row('Total', taka(o.total), true)}
      </Block>

      <View style={{ gap: S.xs }}>
        <T size="t" heavy>Delivering to</T>
        <T>{[a.first_name, a.last_name].filter(Boolean).join(' ')}{a.phone ? ` · ${a.phone}` : ''}</T>
        <T dim>{[a.address_1, a.address_2, a.city].filter(Boolean).join(', ')}</T>
      </View>
    </ScrollView>
  )
}

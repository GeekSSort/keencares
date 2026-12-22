import { router, useLocalSearchParams } from 'expo-router'
import { Linking, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Disc, Parcel } from '@/components/art'
import { Icon } from '@/components/icon'
import { arrives } from '@/components/order-card'
import { Photo, openProduct } from '@/components/products'
import { Progress, Timeline, courierName, stageWords, stepOf } from '@/components/timeline'
import { Bar, Btn, Card, Foot, H, Notice, Round, Row, ScreenStatusBar, Scroller, Skeleton, Sums, T, tabular } from '@/components/ui'
import { retrieveOrder, shelfSubtotal, taka } from '@/lib/api'
import { dateOf, useOrderAgain, useProgress } from '@/lib/orders'
import { C, M, S, TINT } from '@/lib/theme'
import { useLoad } from '@/lib/use-load'

/** One order: where it is while it is on its way, then what was in it and what it came to. */
export default function OrderDetails() {
  const id = String(useLocalSearchParams<{ id: string }>().id)
  const insets = useSafeAreaInsets()
  const order = useLoad(() => retrieveOrder(id), id)
  const o = order.data
  const progress = useProgress(o)
  const { busy, again } = useOrderAgain()
  const help = <Round icon="headset" label="Get help" onPress={() => router.push('/help')} />

  if (!o) return (
    <View style={{ flex: 1 }}>
      <ScreenStatusBar style="dark" /><Bar title="Order" right={help} />
      {order.loading ? <View style={{ padding: M, gap: S.md }}><Skeleton height={190} radius={28} /><Skeleton height={160} radius={22} /></View>
        : <Notice icon="wifi-slash" title="Could not load this order" body={order.error}><Btn title="Try again" onPress={order.reload} style={{ alignSelf: 'stretch' }} /></Notice>}
    </View>
  )
  const t = progress.data
  const cancelled = o.status === 'canceled' || !!t?.cancelled
  const at = t ? stepOf(t) : 0
  const done = !cancelled && !!t && at === 3
  const moving = !cancelled && !done
  const a = o.shipping_address || {}
  const delivered = t?.steps[3]?.at
  const rows: [string, string][] = [['Products', taka(shelfSubtotal(o))]]
  if (Number(o.discount_total) > 0) rows.push(['Discount', `−${taka(o.discount_total)}`])
  rows.push(['Delivery', Number(o.shipping_total) ? taka(o.shipping_total) : 'Free'])

  return (
    <View style={{ flex: 1 }}>
      <ScreenStatusBar style={moving ? 'light' : 'dark'} />
      <Scroller shade={moving ? C.deep : C.bg} contentContainerStyle={{ paddingBottom: moving ? insets.bottom + S.xxl : S.xl }}>
        {moving ? (
          <View style={{ backgroundColor: C.deep, overflow: 'hidden', paddingBottom: 60 }}>
            <Disc size={380} color={C.deep2} style={{ right: -100, top: -60 }} />
            <Bar title={`Order #${o.display_id}`} right={help} light />
            <View style={{ paddingHorizontal: 20, paddingTop: S.md, gap: 6 }}><H size={46} color="#FFFFFF" head>{t ? stageWords(t) : 'We have your order'}</H><T size="l" color={C.onDeep}>Arrives {arrives(o)}</T></View>
            <View style={{ paddingHorizontal: S.sm, paddingTop: S.xl }}><Progress at={at} dark /></View>
          </View>
        ) : (
          <>
            <Bar title={`Order #${o.display_id}`} right={help} />
            <View style={{ marginHorizontal: M, marginTop: S.sm, borderRadius: 28, backgroundColor: cancelled ? C.redSoft : TINT.mint.bg, padding: 20, overflow: 'hidden', gap: 6, minHeight: 128 }}>
              {!cancelled && <View style={{ position: 'absolute', right: -30, bottom: -54 }}><Parcel width={150} /></View>}
              <H size={40} head>{cancelled ? 'Cancelled' : 'Delivered'}</H>
              <T style={{ width: '62%' }}>{cancelled ? `Ordered ${dateOf(o.created_at)}. Nothing to pay.` : `${dateOf(delivered || o.created_at)}. It came to ${taka(o.total)}.`}</T>
            </View>
          </>
        )}
        <View style={{ paddingHorizontal: M, marginTop: moving ? -32 : S.md, gap: S.md }}>
          {moving && (
            <View style={{ borderRadius: 26, backgroundColor: C.lime, paddingVertical: S.lg, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: C.ink, alignItems: 'center', justifyContent: 'center' }}><Icon name="hand-coins" size={25} color={C.lime} /></View>
              <View style={{ flex: 1 }}><T semi size="s">Keep ready for the rider</T><H size={36} color={C.ink} style={tabular}>{taka(o.total)}</H></View>
            </View>
          )}
          {moving && (t ? <Card style={{ padding: 20 }}><Timeline order={t} /></Card> : progress.loading ? <Skeleton height={180} radius={22} /> : null)}
          {!!t?.courier?.tracking_url && moving && <Btn title={`See it on ${courierName(t.courier.name)}`} kind="soft" icon="truck" onPress={() => Linking.openURL(t.courier!.tracking_url!)} />}
          <Card style={{ paddingVertical: S.xs, paddingHorizontal: 14 }}>
            {(o.items || []).map((i: any, n: number) => (
              <Pressable key={i.id} accessibilityRole="button" disabled={!i.product_handle} onPress={() => openProduct(i.product_handle)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.md, borderBottomWidth: n === o.items.length - 1 ? 0 : 1, borderBottomColor: C.line, opacity: pressed ? 0.6 : 1 })}>
                <Photo source={i.thumbnail} size={64} w={128} radius={16} />
                <View style={{ flex: 1 }}><T semi numberOfLines={2} style={{ lineHeight: 20 }}>{i.product_title || i.title}</T><T dim size="s">{i.quantity} pack{Number(i.quantity) === 1 ? '' : 's'}</T></View>
                <H size={22} color={C.ink} style={tabular}>{taka(Number(i.unit_price) * Number(i.quantity))}</H>
              </Pressable>
            ))}
          </Card>
          <Card style={{ paddingVertical: S.xs }}>
            <Row icon="map-pin" title={[a.first_name, a.last_name].filter(Boolean).join(' ') || 'Sent to'} sub={[a.address_1, a.address_2, a.city].filter(Boolean).join(', ')} last={!a.phone} />
            {!!a.phone && <Row icon="phone" title={a.phone} sub="The rider calls this number" last />}
          </Card>
          <View style={{ paddingHorizontal: S.xs, paddingTop: S.sm }}><Sums rows={rows} total={['Total', taka(o.total)]} /></View>
          <Btn title="Something wrong with this order?" kind="text" onPress={() => router.push('/help')} />
        </View>
      </Scroller>
      {!moving && <Foot><Btn title="Order all of this again" icon="arrow-counter-clockwise" loading={busy === o.id} onPress={() => again(o)} /></Foot>}
    </View>
  )
}

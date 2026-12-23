import { router } from 'expo-router'
import { Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Icon } from '@/components/icon'
import { CurrentOrder } from '@/components/order-card'
import { Photo } from '@/components/products'
import { Bar, Btn, Card, H, Notice, ScreenStatusBar, Section, Skeleton, T, Title, tabular } from '@/components/ui'
import { taka } from '@/lib/api'
import { currentOrder, dateOf, openOrder, useOrderAgain } from '@/lib/orders'
import { useShop } from '@/lib/store'
import { C, M, S, TINT } from '@/lib/theme'
import { useShelf } from '@/lib/use-shelf'

/** The word on an order that is no longer on its way. */
const wordOf = (o: any): [string, boolean] => o.status === 'canceled' ? ['Cancelled', false] : o.fulfillment_status === 'delivered' ? ['Delivered', true] : ['shipped', 'fulfilled', 'partially_shipped'].includes(o.fulfillment_status) ? ['Sent', true] : ['Placed', true]

export default function Orders() {
  const insets = useSafeAreaInsets()
  const { signedIn } = useShop()
  const { data, loading, error, reload } = useShelf()
  const { busy, again } = useOrderAgain()
  const orders = data?.orders || []
  const now = currentOrder(orders)
  const past = orders.filter((o) => o.id !== now?.id)
  return (
    <View style={{ flex: 1 }}>
      <ScreenStatusBar style="dark" /><Bar />
      <ScrollView contentContainerStyle={{ paddingHorizontal: M, paddingBottom: insets.bottom + S.xxl, gap: S.md }} refreshControl={<RefreshControl refreshing={loading && orders.length > 0} onRefresh={reload} tintColor={C.green} colors={[C.green]} />}>
        <Title>Your orders</Title>
        {!signedIn ? <Notice icon="receipt" title="Sign in to see them" body="Or follow one order with its number and your mobile number."><Btn title="Sign in" onPress={() => router.push('/signin')} style={{ alignSelf: 'stretch' }} /><Btn title="Track an order" kind="text" onPress={() => router.push('/track')} /></Notice>
          : loading && !orders.length ? <><Skeleton height={180} radius={28} /><Skeleton height={190} radius={22} /></>
          : error && !orders.length ? <Notice icon="wifi-slash" title="Could not load them" body={error}><Btn title="Try again" onPress={reload} style={{ alignSelf: 'stretch' }} /></Notice>
          : !orders.length ? <Notice icon="receipt" title="No orders yet" body="Your first one will show up here."><Btn title="Start shopping" onPress={() => router.navigate('/')} style={{ alignSelf: 'stretch' }} /></Notice> : null}
        {!!now && <CurrentOrder order={now} />}
        {!!now && past.length > 0 && <Section title="Before this" style={{ marginTop: S.sm }} />}
        {past.map((o) => {
          const [word, good] = wordOf(o)
          const items: any[] = o.items || []
          return (
            <Card key={o.id} style={{ gap: 14 }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Order ${o.display_id}, ${word}. See details.`} onPress={() => openOrder(o.id)} style={({ pressed }) => ({ gap: 14, opacity: pressed ? 0.6 : 1 })}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View><T bold>Order #{o.display_id}</T><T dim size="s">{dateOf(o.created_at)}</T></View>
                  <View style={{ height: 30, borderRadius: 15, paddingHorizontal: S.md, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: good ? TINT.mint.bg : C.redSoft }}><Icon name={good ? 'check' : 'x'} size={13} color={good ? C.link : C.red} /><T bold size="s" color={good ? C.link : C.red}>{word}</T></View>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
                  {items.slice(0, 3).map((i) => <Photo key={i.id} source={i.thumbnail} size={60} w={128} radius={16} />)}
                  {items.length > 3 && <T bold dim>+{items.length - 3}</T>}
                  <H size={26} color={C.ink} style={[tabular, { marginLeft: 'auto' }]}>{taka(o.total)}</H>
                </View>
              </Pressable>
              <View style={{ flexDirection: 'row', gap: S.sm }}>
                <Btn title="See details" kind="sage" onPress={() => openOrder(o.id)} style={{ flex: 1 }} />
                <Btn title="Order again" kind="sage" icon="arrow-counter-clockwise" loading={busy === o.id} disabled={!!busy} onPress={() => again(o)} style={{ flex: 1, backgroundColor: C.lime }} />
              </View>
            </Card>
          )
        })}
      </ScrollView>
    </View>
  )
}

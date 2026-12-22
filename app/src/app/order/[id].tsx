import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState, type ReactNode } from 'react'
import { AccessibilityInfo, Animated, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Confetti, Seal } from '@/components/art'
import { Icon, type Glyph } from '@/components/icon'
import { arrives } from '@/components/order-card'
import { Btn, Card, H, ScreenStatusBar, Scroller, Skeleton, T } from '@/components/ui'
import { retrieveOrder, taka } from '@/lib/api'
import { C, M, S } from '@/lib/theme'
import { useLoad } from '@/lib/use-load'

const Next = ({ icon, title, sub, last }: { icon: Glyph; title: string; sub: string; last?: boolean }): ReactNode => (
  <View style={{ flexDirection: 'row', gap: 14, paddingBottom: last ? 0 : S.lg }}>
    {!last && <View style={{ position: 'absolute', left: 20, top: 42, bottom: 0, width: 2, backgroundColor: C.edge }} />}
    <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.sage, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={21} color={C.green} /></View>
    <View style={{ flex: 1 }}><T bold>{title}</T><T dim size="s">{sub}</T></View>
  </View>
)

/** The moment to remember: it worked, what happens now, and what to keep ready. */
export default function OrderPlaced() {
  const id = String(useLocalSearchParams<{ id: string }>().id)
  const insets = useSafeAreaInsets()
  const tall = useWindowDimensions().height
  const { data: o, error } = useLoad(() => retrieveOrder(id), id)
  const [pop] = useState(() => new Animated.Value(0))
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then((still) => still ? pop.setValue(1) : Animated.spring(pop, { toValue: 1, friction: 5, tension: 70, useNativeDriver: true }).start(), () => pop.setValue(1))
  }, [pop])
  const name = o?.shipping_address?.first_name
  return (
    <View style={{ flex: 1, backgroundColor: C.lime }}>
      <ScreenStatusBar style="dark" />
      <Scroller shade={C.lime} contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + S.lg, paddingHorizontal: M, paddingBottom: S.lg, gap: S.xl }}>
        <Confetti />
        <View style={{ marginBottom: 24 }}>
          <Image source={require('../../../assets/welcome/people-order.jpg')} contentFit="cover" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: tall < 740 ? 150 : 230, borderRadius: 28 }} />
          <Animated.View style={{ position: 'absolute', alignSelf: 'center', bottom: -44, transform: [{ scale: pop }] }}><Seal size={96} color={C.deep}><Icon name="check" size={46} color={C.lime} /></Seal></Animated.View>
        </View>
        <View style={{ gap: S.sm }}>
          <H size={56} head style={{ textAlign: 'center' }}>Order placed!</H>
          <T size="l" style={{ textAlign: 'center' }}>Thank you{name ? `, ${name}` : ''}.{o ? <> Your order is <T bold size="l">#{o.display_id}</T>.</> : null}</T>
        </View>
        <Card style={{ borderRadius: 28, padding: 20, borderWidth: 0 }}>
          <H size={26} head style={{ marginBottom: S.lg }}>What happens now</H>
          {o || error ? (
            <>
              <Next icon="phone" title="We confirm your order" sub={o?.shipping_address?.phone ? `We may call ${o.shipping_address.phone}` : 'We may call you'} />
              <Next icon="package" title="We pack it" sub="And hand it to the courier" />
              <Next icon="hand-coins" title={o ? `It arrives ${arrives(o)}` : 'It arrives'} sub={o ? `Keep ${taka(o.total)} ready for the rider` : 'Pay the rider in cash'} last />
            </>
          ) : <View style={{ gap: S.lg }}><Skeleton height={42} /><Skeleton height={42} /><Skeleton height={42} /></View>}
        </Card>
      </Scroller>
      <View style={{ paddingHorizontal: M, paddingBottom: Math.max(insets.bottom, S.md) + S.xs, gap: S.xs }}>
        <Btn title="Follow my order" onPress={() => { router.dismissTo('/'); router.push({ pathname: '/orders/[id]', params: { id } }) }} />
        <Btn title="Keep shopping" kind="text" color={C.ink} onPress={() => router.dismissTo('/')} />
      </View>
    </View>
  )
}

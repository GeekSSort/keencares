import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { useState, type ReactNode } from 'react'
import { useWindowDimensions, View } from 'react-native'
import Animated, { Easing, Keyframe, useReducedMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Confetti, Parcel, Seal, Shower } from '@/components/art'
import { Icon, type Glyph } from '@/components/icon'
import { arrives } from '@/components/order-card'
import { rise } from '@/components/motion'
import { Btn, Card, H, ScreenStatusBar, Scroller, Skeleton, T } from '@/components/ui'
import { retrieveOrder, taka } from '@/lib/api'
import { C, M, S } from '@/lib/theme'
import { useLoad } from '@/lib/use-load'

// The order of the moment, in milliseconds: the parcel lands and bursts, then the picture, the tick, the words, and what happens now.
const BURST = 900
const EASE = Easing.bezier(0.23, 1, 0.32, 1)
const land = new Keyframe({
  0: { opacity: 1, transform: [{ translateY: -520 }, { scale: 1 }, { rotate: '-14deg' }] },
  38: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }, { rotate: '0deg' }], easing: Easing.bezier(0.5, 0, 0.9, 0.6) }, // it falls, so it gathers speed
  54: { opacity: 1, transform: [{ translateY: -46 }, { scale: 1 }, { rotate: '5deg' }], easing: EASE },
  70: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }, { rotate: '0deg' }], easing: Easing.bezier(0.5, 0, 0.9, 0.6) },
  84: { opacity: 1, transform: [{ translateY: 0 }, { scale: 0.88 }, { rotate: '0deg' }] },
  100: { opacity: 0, transform: [{ translateY: 0 }, { scale: 1.7 }, { rotate: '0deg' }], easing: EASE },
}).duration(BURST + 150)
/** The tick comes down like a rubber stamp. */
const stamp = new Keyframe({ 0: { opacity: 0, transform: [{ scale: 2.4 }, { rotate: '-40deg' }] }, 60: { opacity: 1, transform: [{ scale: 0.9 }, { rotate: '6deg' }], easing: EASE }, 100: { opacity: 1, transform: [{ scale: 1 }, { rotate: '0deg' }], easing: EASE } }).duration(480).delay(BURST + 350)
const up = (i: number) => rise(i, 30).delay(BURST + i * 110)

const Next = ({ i, icon, title, sub, last }: { i: number; icon: Glyph; title: string; sub: string; last?: boolean }): ReactNode => (
  <Animated.View entering={rise(i, 14)} style={{ flexDirection: 'row', gap: 14, paddingBottom: last ? 0 : S.lg }}>
    {!last && <View style={{ position: 'absolute', left: 20, top: 42, bottom: 0, width: 2, backgroundColor: C.edge }} />}
    <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: C.sage, alignItems: 'center', justifyContent: 'center' }}><Icon name={icon} size={21} color={C.green} /></View>
    <View style={{ flex: 1 }}><T bold>{title}</T><T dim size="s">{sub}</T></View>
  </Animated.View>
)

/** The moment to remember: it worked, what happens now, and what to keep ready. */
export default function OrderPlaced() {
  const id = String(useLocalSearchParams<{ id: string }>().id)
  const insets = useSafeAreaInsets()
  const tall = useWindowDimensions().height
  const { data: o, error } = useLoad(() => retrieveOrder(id), id)
  const still = useReducedMotion()
  const [landed, setLanded] = useState(still)
  const name = o?.shipping_address?.first_name
  return (
    <View style={{ flex: 1, backgroundColor: C.lime }}>
      <ScreenStatusBar style="dark" />
      <Scroller shade={C.lime} contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + S.lg, paddingHorizontal: M, paddingBottom: S.lg, gap: S.xl }}>
        {landed && <Confetti />}
        <Animated.View entering={up(0)} style={{ marginBottom: 24 }}>
          <Image source={require('../../../assets/welcome/people-order.jpg')} contentFit="cover" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ height: tall < 740 ? 150 : 230, borderRadius: 28 }} />
          <View pointerEvents="none" style={{ position: 'absolute', alignSelf: 'center', bottom: -44, width: 96, height: 96 }}>
            {!still && [0, 1].map((i) => <Animated.View key={i} style={{ position: 'absolute', left: 0, top: 0, width: 96, height: 96, borderRadius: 48, borderWidth: 3, borderColor: C.deep, opacity: 0, animationName: { from: { opacity: 0.55, transform: [{ scale: 0.9 }] }, to: { opacity: 0, transform: [{ scale: 2.3 }] } }, animationDuration: 900, animationDelay: BURST + 620 + i * 220, animationFillMode: 'forwards', animationTimingFunction: 'ease-out' }} />)}
          <Animated.View entering={stamp}><Seal size={96} color={C.deep}><Icon name="check" size={46} color={C.lime} /></Seal></Animated.View>
          </View>
        </Animated.View>
        <Animated.View entering={up(2)} style={{ gap: S.sm }}>
          <H size={56} head style={{ textAlign: 'center' }}>Order placed!</H>
          <T size="l" style={{ textAlign: 'center' }}>Thank you{name ? `, ${name}` : ''}.{o ? <> Your order is <T bold size="l">#{o.display_id}</T>.</> : null}</T>
        </Animated.View>
        <Animated.View entering={up(3)}><Card style={{ borderRadius: 28, padding: 20, borderWidth: 0 }}>
          <H size={26} head style={{ marginBottom: S.lg }}>What happens now</H>
          {landed && (o || error) ? (
            <>
              <Next i={0} icon="phone" title="We confirm your order" sub={o?.shipping_address?.phone ? `We may call ${o.shipping_address.phone}` : 'We may call you'} />
              <Next i={2} icon="package" title="We pack it" sub="And hand it to the courier" />
              <Next i={4} icon="hand-coins" title={o ? `It arrives ${arrives(o)}` : 'It arrives'} sub={o ? `Keep ${taka(o.total)} ready for the rider` : 'Pay the rider in cash'} last />
            </>
          ) : <View style={{ gap: S.lg }}><Skeleton height={42} /><Skeleton height={42} /><Skeleton height={42} /></View>}
        </Card></Animated.View>
      </Scroller>
      <View style={{ paddingHorizontal: M, paddingBottom: Math.max(insets.bottom, S.md) + S.xs, gap: S.xs }}>
        <Btn title="Follow my order" onPress={() => { router.dismissTo('/'); router.push({ pathname: '/orders/[id]', params: { id } }) }} />
        <Btn title="Keep shopping" kind="text" color={C.ink} onPress={() => router.dismissTo('/')} />
      </View>
      {!still && <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, right: 0, top: tall * 0.3, alignItems: 'center' }}><Animated.View entering={land} onLayout={() => setTimeout(() => setLanded(true), BURST)} style={{ opacity: 0 }}><Parcel width={190} /></Animated.View></View>}
      {landed && <Shower />}
    </View>
  )
}

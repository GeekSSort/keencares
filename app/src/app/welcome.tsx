import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BackHandler, View, useWindowDimensions, type ScrollViewInstance } from 'react-native'
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, type SharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ring, Seal } from '@/components/art'
import { Icon } from '@/components/icon'
import { Press, pop, rise } from '@/components/motion'
import { Btn, H, ScreenStatusBar, T } from '@/components/ui'
import { taka } from '@/lib/api'
import { useCurtainUp } from '@/lib/opening'
import { useDelivery } from '@/lib/shop'
import { C, M, S } from '@/lib/theme'
import { welcomed } from '@/lib/welcome'

const card = { position: 'absolute' as const, backgroundColor: '#FFFFFF', borderRadius: 24, padding: 14, boxShadow: '0px 14px 30px rgba(14,40,26,0.18)' }

type Turn = { x: SharedValue<number>; i: number; width: number }
/** What the finger does to a page while it turns: the photo lags behind, its sticker grows into place, the words come in after it. */
function useTurn({ x, i, width }: Turn) {
  // `off`: -1 the page is still to come, 0 it is open, 1 it has gone. Each style reads `x` itself: read inside a helper, it would not follow the finger
  return {
    photo: useAnimatedStyle(() => ({ transform: [{ translateX: (x.get() / width - i) * width * 0.28 }] })),
    sticker: useAnimatedStyle(() => { const off = x.get() / width - i; return { opacity: interpolate(Math.abs(off), [0, 0.6], [1, 0], 'clamp'), transform: [{ scale: interpolate(Math.abs(off), [0, 0.8], [1, 0.5], 'clamp') }, { rotate: `${interpolate(off, [-1, 1], [24, -24], 'clamp')}deg` }] } }),
    words: useAnimatedStyle(() => { const off = x.get() / width - i; return { opacity: interpolate(Math.abs(off), [0, 0.7], [1, 0], 'clamp'), transform: [{ translateX: -off * width * 0.25 }] } }),
  }
}
const Photo = ({ turn, pic, open, height, top, children }: { turn: Turn; pic: number; open: boolean; height: number; top: number; children: ReactNode }) => {
  const { photo, sticker } = useTurn(turn)
  const seen = useCurtainUp()
  return (
    <View style={{ height, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View style={[{ flex: 1 }, photo]}>
        {/* the open picture comes slowly nearer */}
        <Animated.View style={{ flex: 1, transform: [{ scale: open ? 1.07 : 1 }], transitionProperty: 'transform', transitionDuration: 7000, transitionTimingFunction: 'ease-out' }}><Image source={pic} contentFit="cover" contentPosition="top" style={{ flex: 1 }} /></Animated.View>
      </Animated.View>
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: top + 90, experimental_backgroundImage: 'linear-gradient(rgba(10,17,13,0.6), rgba(10,17,13,0))' }} />
      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }, sticker]}>{seen && <Animated.View entering={pop(450)} style={{ flex: 1 }}>{children}</Animated.View>}</Animated.View>
    </View>
  )
}
const Words = ({ turn, children }: { turn: Turn; children: ReactNode }) => <Animated.View style={[{ gap: S.sm }, useTurn(turn).words]}>{children}</Animated.View>
/** One part of the line at the top; it fills as the page turns. */
function Part({ x, i, width }: Turn) {
  const fill = useAnimatedStyle(() => ({ width: `${interpolate(x.get() / width - i, [-1, 0], [0, 100], 'clamp')}%` }))
  return <View style={{ flex: 1, height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.4)' }}><Animated.View style={[{ height: 4, backgroundColor: '#FFFFFF' }, fill]} /></View>
}

/** The first launch: three pages that say what the shop is, then join, sign in or look around. */
export default function Welcome() {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const d = useDelivery()
  const [at, setAt] = useState(0)
  const pager = useRef<ScrollViewInstance>(null)
  const x = useSharedValue(0)
  const seen = useCurtainUp()
  const onScroll = useAnimatedScrollHandler((e) => { x.set(e.contentOffset.x) })
  const done = () => { welcomed(); router.replace('/join') }
  const go = (n: number) => { if (n > 2) return done(); setAt(n); pager.current?.scrollTo({ x: n * width }) }
  // the phone's Back turns to the page before; on the first page it leaves the app as usual
  useEffect(() => {
    const s = BackHandler.addEventListener('hardwareBackPress', () => { if (!at) return false; setAt(at - 1); pager.current?.scrollTo({ x: (at - 1) * width }); return true })
    return () => s.remove()
  }, [at, width])

  // the photo fills the top and the words keep their room under it
  const photo = Math.max(260, Math.min(height * 0.64, height - insets.bottom - 300))
  const pages: { pic: number; title: string; text: string; extra: ReactNode }[] = [
    {
      pic: require('../../assets/welcome/people-original.jpg'), title: 'Only the real thing', text: 'Every product is original. Skincare, supplements and baby care from brands you know.',
      extra: <Seal size={112} color={C.lime} style={{ position: 'absolute', right: 18, bottom: 44, transform: [{ rotate: '-10deg' }] }}><H size={30} color={C.ink}>100%</H><H size={18} color={C.ink}>original</H></Seal>,
    },
    {
      pic: require('../../assets/welcome/people-door.jpg'), title: 'Pay when it arrives', text: `Cash on delivery all over Bangladesh.${d ? ` ${d.inside_fee ? taka(d.inside_fee) : 'Free'} inside Dhaka, ${d.outside_fee ? taka(d.outside_fee) : 'free'} outside.` : ''}`,
      extra: <View style={[card, { left: 20, bottom: 46, flexDirection: 'row', alignItems: 'center', gap: 10, transform: [{ rotate: '-3deg' }] }]}><Icon name="hand-coins" size={26} color={C.green} /><T bold>Pay at the door</T></View>,
    },
    {
      pic: require('../../assets/welcome/people-family.jpg'), title: 'Never run out again', text: 'The app counts the days your pack has left. One tap and it is on its way again.',
      extra: <View style={[card, { right: 20, bottom: 46, flexDirection: 'row', alignItems: 'center', gap: 12, transform: [{ rotate: '3deg' }] }]}><Ring part={0.12} color="#D8432B" size={52}><H size={22} color={C.ink}>5</H></Ring><View><T bold>5 days left</T><T semi size="s" color={C.link}>Buy again</T></View></View>,
    },
  ]
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenStatusBar style="light" />
      <Animated.ScrollView ref={pager as never} onScroll={onScroll} scrollEventThrottle={16} horizontal pagingEnabled bounces={false} overScrollMode="never" showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(e) => setAt(Math.max(0, Math.min(2, Math.round(e.nativeEvent.contentOffset.x / width))))}>
        {pages.map((p, i) => (
          <View key={p.title} accessibilityElementsHidden={i !== at} importantForAccessibility={i === at ? 'auto' : 'no-hide-descendants'} style={{ width }}>
            <Photo turn={{ x, i, width }} pic={p.pic} open={i === at} height={photo} top={insets.top}>{p.extra}</Photo>
            <View style={{ flex: 1, marginTop: -28, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: C.bg, paddingHorizontal: S.xl, paddingTop: S.xl }}><Words turn={{ x, i, width }}>{seen && <><Animated.View entering={rise(2)}><H size={44} head>{p.title}</H></Animated.View><Animated.View entering={rise(4)}><T size="l">{p.text}</T></Animated.View></>}</Words></View>
          </View>
        ))}
      </Animated.ScrollView>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: M, right: M, top: insets.top + S.md, gap: S.md }}>
        <View accessible accessibilityLabel={`Page ${at + 1} of 3`} style={{ flexDirection: 'row', gap: 6 }}>{pages.map((p, i) => <Part key={p.title} x={x} i={i} width={width} />)}</View>
        <Press testID="welcome-skip" accessibilityRole="button" onPress={done} style={{ alignSelf: 'flex-end', height: 44, borderRadius: 22, paddingHorizontal: 18, backgroundColor: 'rgba(255,255,255,0.9)', justifyContent: 'center' }}><T bold size="s">Skip</T></Press>
      </View>
      <View style={{ position: 'absolute', left: M, right: M, bottom: Math.max(insets.bottom, S.lg) + S.xs }}><Btn testID="welcome-next" title={at === 2 ? 'Get started' : 'Next'} onPress={() => go(at + 1)} /></View>
    </View>
  )
}

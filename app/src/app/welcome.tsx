import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BackHandler, Pressable, ScrollView, View, useWindowDimensions, type ScrollViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ring, Seal } from '@/components/art'
import { Icon } from '@/components/icon'
import { Btn, H, ScreenStatusBar, T } from '@/components/ui'
import { taka } from '@/lib/api'
import { useDelivery } from '@/lib/shop'
import { C, M, S } from '@/lib/theme'
import { welcomed } from '@/lib/welcome'

const card = { position: 'absolute' as const, backgroundColor: '#FFFFFF', borderRadius: 24, padding: 14, boxShadow: '0px 14px 30px rgba(14,40,26,0.18)' }

/** The first launch: three pages that say what the shop is, then join, sign in or look around. */
export default function Welcome() {
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const d = useDelivery()
  const [at, setAt] = useState(0)
  const pager = useRef<ScrollViewInstance>(null)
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
      <ScrollView ref={pager} horizontal pagingEnabled bounces={false} overScrollMode="never" showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(e) => setAt(Math.max(0, Math.min(2, Math.round(e.nativeEvent.contentOffset.x / width))))}>
        {pages.map((p, i) => (
          <View key={p.title} accessibilityElementsHidden={i !== at} importantForAccessibility={i === at ? 'auto' : 'no-hide-descendants'} style={{ width }}>
            <View style={{ height: photo }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Image source={p.pic} contentFit="cover" contentPosition="top" style={{ flex: 1 }} />
              <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: insets.top + 90, experimental_backgroundImage: 'linear-gradient(rgba(10,17,13,0.6), rgba(10,17,13,0))' }} />
              {p.extra}
            </View>
            <View style={{ flex: 1, marginTop: -28, borderTopLeftRadius: 32, borderTopRightRadius: 32, backgroundColor: C.bg, paddingHorizontal: S.xl, paddingTop: S.xl, gap: S.sm }}><H size={44} head>{p.title}</H><T size="l">{p.text}</T></View>
          </View>
        ))}
      </ScrollView>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: M, right: M, top: insets.top + S.md, gap: S.md }}>
        <View accessible accessibilityLabel={`Page ${at + 1} of 3`} style={{ flexDirection: 'row', gap: 6 }}>{pages.map((p, i) => <View key={p.title} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= at ? '#FFFFFF' : 'rgba(255,255,255,0.4)' }} />)}</View>
        <Pressable testID="welcome-skip" accessibilityRole="button" onPress={done} style={({ pressed }) => ({ alignSelf: 'flex-end', height: 44, borderRadius: 22, paddingHorizontal: 18, backgroundColor: 'rgba(255,255,255,0.9)', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}><T bold size="s">Skip</T></Pressable>
      </View>
      <View style={{ position: 'absolute', left: M, right: M, bottom: Math.max(insets.bottom, S.lg) + S.xs }}><Btn testID="welcome-next" title={at === 2 ? 'Get started' : 'Next'} onPress={() => go(at + 1)} /></View>
    </View>
  )
}

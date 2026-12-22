import { Image, type ImageSource } from 'expo-image'
import { router } from 'expo-router'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { BackHandler, Pressable, ScrollView, View, useWindowDimensions, type ScrollViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Disc, Door, Parcel, Ring, Seal } from '@/components/art'
import { Icon } from '@/components/icon'
import { Btn, H, ScreenStatusBar, T } from '@/components/ui'
import { taka } from '@/lib/api'
import { useDelivery } from '@/lib/shop'
import { C, M, S, TINT } from '@/lib/theme'
import { welcomed } from '@/lib/welcome'

const PIC: Record<string, ImageSource> = { mag: require('../../assets/welcome/mag.jpg'), sali: require('../../assets/welcome/sali.jpg'), cosrx: require('../../assets/welcome/cosrx.jpg'), hsn: require('../../assets/welcome/hsn.jpg'), glyc: require('../../assets/welcome/glyc.jpg') }
// the drawings are laid out for a 390 x 420 stage and scaled to the phone
const STAGE = { w: 390, h: 420 }

const Arch = ({ pic, x, y, w, h, zoom = 1 }: { pic: string; x: number; y: number; w: number; h: number; zoom?: number }) => (
  <View style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderTopLeftRadius: w / 2, borderTopRightRadius: w / 2, borderBottomLeftRadius: 26, borderBottomRightRadius: 26, backgroundColor: '#FFFFFF', overflow: 'hidden', paddingTop: 26, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 18px 34px rgba(110,30,60,0.12)' }}>
    <Image source={PIC[pic]} contentFit="contain" style={{ width: w - 6, height: h * 0.7, transform: [{ scale: zoom }] }} />
  </View>
)
const Mini = ({ pic, name, days, part, color, x, y, turn, buy }: { pic: string; name: string; days: number; part: number; color: string; x: number; y: number; turn: string; buy?: boolean }) => (
  <View style={{ position: 'absolute', left: x, top: y, width: 312, borderRadius: 26, backgroundColor: '#FFFFFF', padding: 14, gap: 12, transform: [{ rotate: turn }], boxShadow: '0px 18px 34px rgba(30,80,30,0.14)' }}>
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ width: 68, height: 68, borderRadius: 18, backgroundColor: C.photo, isolation: 'isolate', padding: 7 }}><View style={{ flex: 1, mixBlendMode: 'multiply' }}><Image source={PIC[pic]} contentFit="contain" style={{ flex: 1 }} /></View></View>
      <View style={{ flex: 1 }}><T semi numberOfLines={2} style={{ fontSize: 15, lineHeight: 19 }}>{name}</T><T dim size="s">{days} days left</T></View>
      <Ring part={part} color={color} size={64}><H size={24} color={C.ink}>{days}</H></Ring>
    </View>
    {buy && <View style={{ height: 48, borderRadius: 24, backgroundColor: C.lime, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}><Icon name="arrow-counter-clockwise" size={18} /><T bold>Buy again</T></View>}
  </View>
)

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

  // what is left for the drawing once the words, the button and the bars at the top have their room
  const room = Math.max(200, height - insets.top - insets.bottom - 96 - 200 - 90)
  const scale = Math.min(width / STAGE.w, room / STAGE.h, 1.25)
  const pages: { bg: string; soft: string; title: string; text: string; art: ReactNode }[] = [
    {
      bg: TINT.pink.bg, soft: TINT.pink.soft, title: 'Only the real thing', text: 'Every product is original. Skincare, supplements and baby care from brands you know.',
      art: <>
        <Arch pic="mag" x={22} y={92} w={118} h={220} /><Arch pic="cosrx" x={258} y={106} w={116} h={206} /><Arch pic="sali" x={136} y={26} w={128} h={306} zoom={1.9} />
        <Seal size={122} color={C.lime} style={{ position: 'absolute', left: 206, top: 278, transform: [{ rotate: '-10deg' }] }}><H size={32} color={C.ink}>100%</H><H size={20} color={C.ink}>original</H></Seal>
      </>,
    },
    {
      bg: TINT.blue.bg, soft: TINT.blue.soft, title: 'Pay when it arrives', text: `Cash on delivery all over Bangladesh.${d ? ` ${d.inside_fee ? taka(d.inside_fee) : 'Free'} inside Dhaka, ${d.outside_fee ? taka(d.outside_fee) : 'free'} outside.` : ''}`,
      art: <>
        <View style={{ position: 'absolute', left: 72, top: 24 }}><Door width={246} /></View>
        <View style={{ position: 'absolute', left: 30, top: 266 }}><Parcel width={152} /></View>
        <View style={{ position: 'absolute', left: 206, top: 216, width: 172, borderRadius: 22, backgroundColor: '#FFFFFF', padding: 16, gap: 4, transform: [{ rotate: '4deg' }], boxShadow: '0px 16px 30px rgba(14,60,90,0.16)' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Icon name="hand-coins" size={20} color={C.green} /><T semi size="s" color={C.link}>Pay at the door</T></View>
          <H size={38} color={C.ink}>৳1,820</H><T dim size="s">Cash on delivery</T>
        </View>
      </>,
    },
    {
      bg: TINT.mint.bg, soft: TINT.mint.soft, title: 'Never run out again', text: 'The app counts the days your pack has left. One tap and it is on its way again.',
      art: <>
        <Mini pic="hsn" name="Nature's Bounty Hair, Skin and Nails" days={62} part={0.7} color={C.green} x={52} y={20} turn="-4deg" />
        <Mini pic="mag" name="NOW Magnesium Glycinate, 180" days={24} part={0.4} color={C.amber} x={26} y={122} turn="3deg" />
        <Mini pic="glyc" name="The Ordinary Glycolic Acid 7% Toner" days={5} part={0.12} color="#D8432B" x={40} y={226} turn="-2deg" buy />
      </>,
    },
  ]
  return (
    <View style={{ flex: 1, backgroundColor: pages[at].bg }}>
      <ScreenStatusBar style="dark" />
      <ScrollView ref={pager} horizontal pagingEnabled bounces={false} overScrollMode="never" showsHorizontalScrollIndicator={false} onMomentumScrollEnd={(e) => setAt(Math.max(0, Math.min(2, Math.round(e.nativeEvent.contentOffset.x / width))))}>
        {pages.map((p, i) => (
          <View key={p.title} accessibilityElementsHidden={i !== at} importantForAccessibility={i === at ? 'auto' : 'no-hide-descendants'} style={{ width, backgroundColor: p.bg, overflow: 'hidden', paddingTop: insets.top + 88 }}>
            <Disc size={width * 1.22} color={p.soft} style={{ left: -width * 0.11, top: insets.top + 50 }} />
            <View style={{ height: STAGE.h * scale, alignItems: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <View style={{ width: STAGE.w, height: STAGE.h, transformOrigin: 'top', transform: [{ scale }] }}>{p.art}</View>
            </View>
            <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: S.xl, gap: S.md, paddingBottom: Math.max(insets.bottom, S.lg) + 78 }}><H size={46} head>{p.title}</H><T size="l">{p.text}</T></View>
          </View>
        ))}
      </ScrollView>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: M, right: M, top: insets.top + S.md, gap: S.md }}>
        <View accessible accessibilityLabel={`Page ${at + 1} of 3`} style={{ flexDirection: 'row', gap: 6 }}>{pages.map((p, i) => <View key={p.title} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i <= at ? C.ink : 'rgba(14,40,26,0.18)' }} />)}</View>
        <Pressable testID="welcome-skip" accessibilityRole="button" onPress={done} style={({ pressed }) => ({ alignSelf: 'flex-end', height: 44, borderRadius: 22, paddingHorizontal: 18, backgroundColor: 'rgba(255,255,255,0.75)', justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}><T bold size="s">Skip</T></Pressable>
      </View>
      <View style={{ position: 'absolute', left: M, right: M, bottom: Math.max(insets.bottom, S.lg) + S.xs }}><Btn testID="welcome-next" title={at === 2 ? 'Get started' : 'Next'} onPress={() => go(at + 1)} /></View>
    </View>
  )
}

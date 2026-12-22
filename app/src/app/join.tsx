import { Image } from 'expo-image'
import { router } from 'expo-router'
import { ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Btn, H, ScreenStatusBar } from '@/components/ui'
import { C, S, TINT } from '@/lib/theme'

const Tile = ({ pic, bg, h }: { pic: number; bg: string; h: number }) => (
  <View style={{ height: h, borderRadius: 26, backgroundColor: bg, isolation: 'isolate', padding: 16 }}><View style={{ flex: 1, mixBlendMode: 'multiply' }}><Image source={pic} contentFit="contain" style={{ flex: 1 }} /></View></View>
)
/** After the welcome pages: make an account, sign in, or just look around. */
export default function Join() {
  const insets = useSafeAreaInsets()
  const home = () => router.replace('/')
  return (
    <View style={{ flex: 1 }}>
      <ScreenStatusBar style="dark" />
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: -14, right: -14, top: -40, flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1, gap: 10 }}><Tile pic={require('../../assets/welcome/cosrx.jpg')} bg={TINT.pink.bg} h={210} /><Tile pic={require('../../assets/welcome/mag.jpg')} bg={TINT.mint.bg} h={230} /></View>
        <View style={{ flex: 1, gap: 10, marginTop: -50 }}><Tile pic={require('../../assets/welcome/aveeno.jpg')} bg={TINT.blue.bg} h={220} /><Tile pic={require('../../assets/welcome/sali.jpg')} bg={TINT.cream.bg} h={240} /><Tile pic={require('../../assets/welcome/hsn.jpg')} bg={TINT.peach.bg} h={120} /></View>
        <View style={{ flex: 1, gap: 10, marginTop: 10 }}><Tile pic={require('../../assets/welcome/hsn.jpg')} bg={TINT.lavender.bg} h={200} /><Tile pic={require('../../assets/welcome/glyc.jpg')} bg={TINT.sea.bg} h={230} /></View>
      </View>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, maxHeight: '76%', backgroundColor: C.bg, borderTopLeftRadius: 36, borderTopRightRadius: 36 }}>
        <ScrollView bounces={false} contentContainerStyle={{ paddingTop: 30, paddingHorizontal: 20, paddingBottom: Math.max(insets.bottom, S.md) + S.sm, gap: 10 }}>
          <Image source={require('../../assets/images/logo.png')} contentFit="contain" contentPosition="left" accessibilityLabel="KeenCares" style={{ width: 142, height: 40 }} />
          <H size={46} head style={{ marginTop: S.sm, marginBottom: S.md }}>Good things for you and your family</H>
          <Btn testID="join-signup" title="Create an account" onPress={() => { home(); router.push('/signup') }} />
          <Btn testID="join-signin" title="I have an account" kind="soft" onPress={() => { home(); router.push('/signin') }} style={{ minHeight: 54 }} />
          <Btn testID="join-look" title="Look around first" kind="text" onPress={home} />
        </ScrollView>
      </View>
    </View>
  )
}

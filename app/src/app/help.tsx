import { router } from 'expo-router'
import { Linking, Pressable, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Leaves } from '@/components/art'
import { Icon, type Glyph } from '@/components/icon'
import { Bar, Card, H, Row, ScreenStatusBar, Scroller, T } from '@/components/ui'
import { SITE, taka } from '@/lib/api'
import { callShop, messageShop, useContact, useDelivery } from '@/lib/shop'
import { useShop } from '@/lib/store'
import { C, M, S, TINT } from '@/lib/theme'

const page = (path: string) => () => { Linking.openURL(SITE + path).catch(() => {}) }

export default function Help() {
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const { signedIn } = useShop()
  const contact = useContact()
  const d = useDelivery()
  const height = insets.top + 232
  const big = (icon: Glyph, title: string, bg: string, fg: string, mark: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flex: 1, height: 124, borderRadius: 26, backgroundColor: bg, padding: 18, justifyContent: 'space-between', transform: [{ scale: pressed ? 0.97 : 1 }] })}><Icon name={icon} size={34} color={mark} /><H size={26} color={fg}>{title}</H></Pressable>
  )
  return (
    <Scroller shade={TINT.mint.bg} contentContainerStyle={{ paddingBottom: insets.bottom + S.xxl }}>
      <ScreenStatusBar style="dark" />
      <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height, backgroundColor: TINT.mint.bg, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden' }}><Leaves color="#D3EDBF" width={width} height={height} /></View>
      <Bar />
      <View style={{ paddingHorizontal: 20, height: 150, gap: S.sm }}><H size={46} head>How can we help?</H><T>People answer here, {contact.hours}.</T></View>
      <View style={{ paddingHorizontal: M, gap: S.md }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {big('phone', 'Call us', C.ink, '#FFFFFF', C.lime, callShop)}
          {contact.whatsapp ? big('whatsapp-logo', 'WhatsApp', C.lime, C.ink, C.ink, () => messageShop()) : big('envelope-simple', 'Write to us', C.lime, C.ink, C.ink, page('/contact'))}
        </View>
        <T bold style={{ marginTop: S.sm }}>About an order</T>
        <Card style={{ paddingVertical: S.xs }}>
          <Row icon="truck" title="Where is my parcel?" onPress={() => router.push(signedIn ? '/orders' : '/track')} />
          <Row icon="x" title="I want to cancel" sub="Call us before it is sent" onPress={callShop} />
          <Row icon="arrow-u-up-left" title="Return or refund" onPress={page('/returns')} last />
        </Card>
        <T bold style={{ marginTop: S.sm }}>Good to know</T>
        <Card style={{ paddingVertical: S.xs }}>
          <Row icon="package" title="Delivery: days and charges" sub={d ? `${taka(d.inside_fee)} inside Dhaka, ${taka(d.outside_fee)} outside` : undefined} onPress={page('/delivery')} />
          <Row icon="seal-check" title="About KeenCares" onPress={page('/about')} />
          <Row icon="question" title="All questions and answers" onPress={page('/faq')} />
          <Row icon="file-text" title="Terms and privacy" onPress={page('/terms')} last />
        </Card>
      </View>
    </Scroller>
  )
}

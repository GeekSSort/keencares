import { router } from 'expo-router'
import { KeyboardAvoidingView, Linking, Pressable, RefreshControl, View, useWindowDimensions } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Leaves } from '@/components/art'
import { Icon, type Glyph } from '@/components/icon'
import { CurrentOrder } from '@/components/order-card'
import { TrackForm } from '@/components/track-form'
import { Btn, Card, H, Row, ScreenStatusBar, Scroller, Skeleton, T, useTabPad } from '@/components/ui'
import { SITE, api } from '@/lib/api'
import { currentOrder } from '@/lib/orders'
import { useContact } from '@/lib/shop'
import { useShop } from '@/lib/store'
import { C, M, R, S, TINT } from '@/lib/theme'
import { useLoad } from '@/lib/use-load'
import { useShelf } from '@/lib/use-shelf'

export default function You() {
  const { ready, signedIn } = useShop()
  if (!ready) return <View style={{ flex: 1 }} />
  return signedIn ? <Mine /> : <SignedOut />
}

/** The deep-green top with the leaves, behind the first part of the screen. */
const Top = ({ height }: { height: number }) => {
  const { width } = useWindowDimensions()
  return <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height, backgroundColor: C.deep, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden' }}><Leaves color={C.deep2} width={width} height={height} /></View>
}

function SignedOut() {
  const top = useSafeAreaInsets().top
  const pad = useTabPad()
  const contact = useContact()
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior="padding">
      <ScreenStatusBar style="light" />
      <Scroller shade={C.deep} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: pad, gap: S.md }}>
        <View style={{ paddingTop: top + S.xxl, paddingBottom: S.xxl, paddingHorizontal: 20, gap: S.md, backgroundColor: C.deep, borderBottomLeftRadius: 36, borderBottomRightRadius: 36, overflow: 'hidden' }}>
          <Top height={420} />
          <H size={50} color="#FFFFFF" head>Make it yours</H>
          <T size="l" color="#D7E5D9">Sign in to see your orders, buy again in one tap and check out faster.</T>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: S.md }}>
            <Btn testID="go-signup" title="Create account" kind="sage" onPress={() => router.push('/signup')} style={{ flex: 1, minHeight: 58, backgroundColor: C.lime }} />
            <Btn testID="go-signin" title="Sign in" kind="sage" onPress={() => router.push('/signin')} style={{ flex: 1, minHeight: 58, backgroundColor: '#FFFFFF' }} />
          </View>
        </View>
        <View style={{ paddingHorizontal: M, paddingTop: S.sm, gap: S.md }}>
          <Card style={{ borderRadius: 28, padding: 18, gap: 14 }}>
            <View style={{ gap: S.xs }}><H size={28} head>Track an order</H><T dim size="s">No account needed.</T></View>
            <TrackForm onFind={(order, phone) => router.push({ pathname: '/track', params: { order, phone } })} />
          </Card>
          <Card style={{ paddingVertical: S.xs }}><Row icon="headset" title="Help and contact" sub={contact.hours} onPress={() => router.push('/help')} last /></Card>
        </View>
      </Scroller>
    </KeyboardAvoidingView>
  )
}

function Mine() {
  const { signOut } = useShop()
  const top = useSafeAreaInsets().top
  const pad = useTabPad()
  const contact = useContact()
  const me = useLoad(() => api<{ customer: any }>('/store/customers/me').then((r) => r.customer))
  const shelf = useShelf()
  const now = currentOrder(shelf.data?.orders || [])
  const name = [me.data?.first_name, me.data?.last_name].filter(Boolean).join(' ')
  const mail = me.data?.email && !/@phone\.invalid$/.test(me.data.email) ? me.data.email : me.data?.phone || ''
  const tile = (icon: Glyph, title: string, bg: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ flex: 1, height: 96, borderRadius: 24, backgroundColor: bg, padding: 14, justifyContent: 'space-between', transform: [{ scale: pressed ? 0.97 : 1 }] })}><Icon name={icon} size={26} color={C.deep} /><T bold size="s">{title}</T></Pressable>
  )
  return (
    <Scroller shade={C.deep} contentContainerStyle={{ paddingBottom: pad }} refreshControl={<RefreshControl refreshing={shelf.loading && !!shelf.data} onRefresh={() => { shelf.reload(); me.reload() }} tintColor="#FFFFFF" progressViewOffset={top} />}>
      <ScreenStatusBar style="light" />
      <Top height={top + (now ? 196 : 146)} />
      <View style={{ paddingTop: top + S.xl, paddingHorizontal: M, gap: S.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: S.xs, paddingBottom: now ? S.md : S.xxl }}>
          <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: C.lime, alignItems: 'center', justifyContent: 'center' }}><H size={40} color={C.ink}>{(name || mail || 'K').charAt(0).toUpperCase()}</H></View>
          <View style={{ flex: 1, gap: 5 }}>{me.data ? <><H size={34} color="#FFFFFF" head numberOfLines={2}>{name || 'Signed in'}</H><T size="s" color="#D7E5D9" numberOfLines={1}>{mail}</T></> : me.error ? <T color="#FFFFFF">{me.error}</T> : <><Skeleton width="70%" height={28} color={C.deep2} /><Skeleton width="50%" color={C.deep2} /></>}</View>
        </View>
        {!!now && <CurrentOrder order={now} light />}
        <View style={{ flexDirection: 'row', gap: S.sm }}>
          {tile('receipt', 'Orders', TINT.blue.bg, () => router.push('/orders'))}
          {tile('arrow-counter-clockwise', 'Buy again', TINT.pink.bg, () => router.navigate('/shelf'))}
          {tile('truck', 'Track', TINT.cream.bg, () => router.push('/track'))}
        </View>
        <Card style={{ paddingVertical: S.xs, borderRadius: R.lg }}>
          <Row icon="headset" title="Help and contact" sub={contact.hours} onPress={() => router.push('/help')} />
          <Row icon="file-text" title="Terms and privacy" onPress={() => { Linking.openURL(`${SITE}/terms`).catch(() => {}) }} last />
        </Card>
        <Btn title="Sign out" kind="text" icon="sign-out" color={C.red} onPress={signOut} />
      </View>
    </Scroller>
  )
}

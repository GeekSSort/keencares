import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { AccessibilityInfo, Animated, Easing, Pressable, RefreshControl, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Btn, Niche, Plank, ScreenStatusBar, Skeleton, T, useLoad, useTabPad } from '@/components/ui'
import { Posters } from '@/components/posters'
import { FIELDS, api, inStock, listProducts, priceOf, taka, thumb } from '@/lib/api'
import { LOW_DAYS, shelfFrom, type ShelfItem } from '@/lib/shelf'
import { useShop } from '@/lib/store'
import { C, F, FONT, M, R, S } from '@/lib/theme'

const open = (item: ShelfItem) => router.push({ pathname: '/product/[handle]', params: { handle: item.product.handle } })
const PER_SHELF = 4

/**
 * The home screen is the customer's own shelf: what they bought, standing on it, counting down. The product that
 * runs out soonest is the hero, with one tap to buy it again. With no orders (or signed out) the shelf is empty
 * and points at the shop.
 */
export default function Shelf() {
  const top = useSafeAreaInsets().top
  const pad = useTabPad()
  const { ready, signedIn } = useShop()
  const shelf = useLoad(async () => {
    if (!signedIn) return { items: [] as ShelfItem[], arriving: null as any }
    const { orders } = await api<{ orders: any[] }>('/store/orders?limit=30&order=-created_at&fields=id,display_id,created_at,status,fulfillment_status,*items')
    const ids = [...new Set(orders.flatMap((o) => (o.items || []).map((i: any) => i.product_id as string)).filter(Boolean))]
    const products = ids.length ? (await listProducts({ id: ids, limit: 100 }, FIELDS)).products : []
    // the newest order that has not been handed over yet
    const arriving = orders.find((o) => o.status !== 'canceled' && !['delivered', 'canceled'].includes(o.fulfillment_status)) || null
    return { items: shelfFrom(orders, products), arriving }
  }, String(signedIn))

  const items = shelf.data?.items || []
  const [hero, ...others] = items
  const low = items.filter((i) => i.daysLeft !== null && i.daysLeft <= LOW_DAYS).length
  const rows = Array.from({ length: Math.ceil(others.length / PER_SHELF) }, (_, i) => others.slice(i * PER_SHELF, i * PER_SHELF + PER_SHELF))
  // while it loads, an empty shelf from before signing in must not show as "nothing yet"
  const loading = !ready || (shelf.loading && !items.length)

  return (
    <ScrollView style={{ backgroundColor: C.field }} contentContainerStyle={{ paddingTop: top + S.md, paddingHorizontal: M, paddingBottom: pad, flexGrow: 1 }}
      refreshControl={<RefreshControl refreshing={shelf.loading && !!shelf.data} onRefresh={shelf.reload} tintColor="#FFFFFF" />}>
      <ScreenStatusBar style="light" />
      <T size="h" field accessibilityRole="header">Your shelf</T>
      <View style={{ marginTop: S.md }}><Posters tone="field" /></View>
      {loading ? (
        <View style={{ marginTop: S.xxl }}><Skeleton field height={272} radius={R.lg} /><Plank /></View>
      ) : !hero ? (
        <Empty signedIn={signedIn} problem={shelf.error} />
      ) : (
        <>
          <T size="m" dim field>{items.length} product{items.length === 1 ? '' : 's'}{low ? `, ${low} running low` : ''}</T>
          <Hero key={hero.product.id} item={hero} />
          <Plank />
          {rows.map((row) => (
            <View key={row[0].product.id} style={{ marginTop: S.xl }}>
              <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
                {[...row, ...Array<null>(PER_SHELF - row.length).fill(null)].map((item, i) => item ? (
                  <Pressable key={item.product.id} accessibilityRole="button" accessibilityLabel={`${item.product.title}${item.daysLeft === null ? '' : `, ${item.daysLeft} days left`}`} onPress={() => open(item)} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.8 : 1 })}>
                    <Niche source={item.product.thumbnail} style={{ aspectRatio: 1 / 1.3 }} />
                  </Pressable>
                ) : <View key={i} style={{ flex: 1 }} />)}
              </View>
              <Plank />
              <View style={{ flexDirection: 'row', gap: 10, marginTop: -S.sm }}>
                {[...row, ...Array<null>(PER_SHELF - row.length).fill(null)].map((item, i) => (
                  <View key={item?.product.id ?? i} style={{ flex: 1, alignItems: 'center' }}>
                    {!!item && item.daysLeft !== null && (
                      <>
                        <T field heavy size="t" style={{ lineHeight: 26, fontVariant: ['tabular-nums'] }}>{item.daysLeft}</T>
                        <T field dim size="s" style={{ lineHeight: 16 }}>day{item.daysLeft === 1 ? '' : 's'}</T>
                      </>
                    )}
                  </View>
                ))}
              </View>
            </View>
          ))}
          {!!shelf.data?.arriving && (
            <View style={{ marginTop: S.xxl }}>
              <Pressable accessibilityRole="button" accessibilityLabel={`Order ${shelf.data.arriving.display_id}, on its way. Track it.`} onPress={() => router.navigate('/account')}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'flex-end', gap: 14, opacity: pressed ? 0.8 : 1 })}>
                <Niche style={{ width: 56, height: 64, justifyContent: 'center' }}><Ionicons name="cube-outline" size={28} color={C.plank} /></Niche>
                <View style={{ flex: 1, paddingBottom: S.sm }}>
                  <T field bold>{['shipped', 'partially_shipped', 'fulfilled'].includes(shelf.data.arriving.fulfillment_status) ? 'On its way' : 'Being packed'}</T>
                  <T field dim size="s">Order {shelf.data.arriving.display_id} · {taka(shelf.data.arriving.total)}</T>
                </View>
                <Ionicons name="chevron-forward" size={20} color={C.onField2} style={{ marginBottom: S.lg }} />
              </Pressable>
              <Plank />
            </View>
          )}
        </>
      )}
    </ScrollView>
  )
}

/**
 * The product running out soonest. Refill is the signature: the bottle lifts off the shelf and leaves for the bag,
 * its niche keeps a dashed outline, and the button turns into "In your bag".
 */
function Hero({ item }: { item: ShelfItem }) {
  const { add, cart } = useShop()
  const p = item.product
  const v = p.variants?.[0]
  const { now } = priceOf(v)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [gone, setGone] = useState(false)
  const inBag = gone || (cart?.items || []).some((i: any) => i.variant_id === v?.id)
  const [fly] = useState(() => new Animated.Value(0))
  const still = useRef(false)
  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then((on) => { still.current = on }) }, [])
  // more than one size or flavour, a prescription item, or out of stock: the product page decides, not one tap
  const oneTap = !!v && (p.variants?.length ?? 0) === 1 && inStock(v) && !(p.metadata?.kc_restricted === true || p.metadata?.kc_restricted === 'true')

  const refill = async () => {
    if (!oneTap) return open(item)
    setBusy(true)
    setProblem('')
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    // 560 ms in all: lift, then leave. With reduced motion the niche simply changes.
    if (!still.current) Animated.timing(fly, { toValue: 1, duration: 560, easing: Easing.bezier(0.3, 0, 0.2, 1), useNativeDriver: true }).start(() => setGone(true))
    try {
      await add(v!.id) // gives the "success" tap when it lands
      if (still.current) setGone(true)
    } catch (e: any) {
      fly.setValue(0)
      setGone(false)
      setProblem(e.message)
    } finally { setBusy(false) }
  }

  const heroSize = [F.hero, F.hero, 88, 72][String(item.daysLeft ?? '').length] ?? 60
  const bottle = {
    opacity: fly.interpolate({ inputRange: [0, 0.6, 1], outputRange: [1, 1, 0] }),
    transform: [
      { translateY: fly.interpolate({ inputRange: [0, 0.22, 1], outputRange: [0, -22, 300] }) },
      { translateX: fly.interpolate({ inputRange: [0, 0.22, 1], outputRange: [0, 0, 60] }) },
      { scale: fly.interpolate({ inputRange: [0, 0.22, 1], outputRange: [1, 1.07, 0.3] }) },
      { rotate: fly.interpolate({ inputRange: [0, 0.22, 1], outputRange: ['0deg', '0deg', '18deg'] }) },
    ],
  }
  return (
    <View style={{ marginTop: S.xxl }}>
      <View style={{ flexDirection: 'row', gap: 18, alignItems: 'flex-end' }}>
        <Pressable accessibilityRole="button" accessibilityLabel={p.title} onPress={() => open(item)} style={{ width: '45%' }}>
          <Niche style={{ height: 272, overflow: 'visible' }}>
            {inBag && <View style={{ position: 'absolute', left: '18%', right: '18%', top: '40%', bottom: '5%', borderWidth: 2, borderStyle: 'dashed', borderColor: 'rgba(0,89,42,0.35)', borderTopLeftRadius: 60, borderTopRightRadius: 60, borderBottomLeftRadius: 10, borderBottomRightRadius: 10 }} />}
            {!(inBag && !busy) && <Animated.View style={[{ width: '92%', height: '78%', marginBottom: '7%' }, bottle]}><Image source={thumb(p.thumbnail, 640)} contentFit="contain" transition={150} style={{ flex: 1 }} /></Animated.View>}
          </Niche>
        </Pressable>
        <View style={{ flex: 1, paddingBottom: 14 }}>
          {item.daysLeft !== null && (
            // one digit sits beside "days left"; longer numbers get smaller and the words drop beneath
            <View accessible accessibilityLabel={`${item.daysLeft} days left`} style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: S.sm }}>
              <T field style={{ fontFamily: FONT.heavy, fontSize: heroSize, lineHeight: heroSize, letterSpacing: -3, fontVariant: ['tabular-nums'] }}>{item.daysLeft}</T>
              <T field dim bold size="t" numberOfLines={1} style={{ flexShrink: 0 }}>day{item.daysLeft === 1 ? '' : 's'} left</T>
            </View>
          )}
          <T field bold numberOfLines={2}>{p.title}</T>
          <T field dim size="s">{item.quantity > 1 ? `${item.quantity} packs · ` : ''}bought {new Date(item.boughtAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}</T>
          {inBag
            ? <Btn title="In your bag" icon="checkmark" iconFirst kind="quiet" style={{ marginTop: 14, alignSelf: 'flex-start', paddingHorizontal: 20 }} onPress={() => router.navigate('/bag')} />
            : <Btn title={oneTap ? `Refill ${taka(now)}` : 'Buy again'} icon={oneTap ? 'refresh' : undefined} iconFirst kind="buy" loading={busy} style={{ marginTop: 14, alignSelf: 'flex-start', paddingHorizontal: 20 }} onPress={refill} />}
          {!!problem && <T field size="s" bold style={{ marginTop: S.sm }}>{problem}</T>}
        </View>
      </View>
    </View>
  )
}

/** Nothing bought yet, or signed out: empty niches waiting, and the way to fill them. */
function Empty({ signedIn, problem }: { signedIn: boolean; problem?: string }) {
  return (
    <>
      <T size="m" dim field>সুস্থতার সঙ্গী</T>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: S.xxxl }}>
        {[0, 1, 2, 3].map((i) => <Niche key={i} dashed style={{ flex: 1, aspectRatio: 1 / 1.5 }} />)}
      </View>
      <Plank />
      <T size="h" field style={{ marginTop: 40, maxWidth: 320 }}>{problem ? 'Your shelf did not load.' : 'Nothing on your shelf yet.'}</T>
      <T field dim style={{ marginTop: S.md, maxWidth: 330 }}>{problem || 'What you order stands here and counts down, so you know when to buy it again.'}</T>
      <Btn title="Go to the shop" kind="white" style={{ marginTop: S.xl, alignSelf: 'flex-start' }} onPress={() => router.navigate('/')} />
      {!signedIn && (
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/account')}
          style={({ pressed }) => ({ marginTop: S.xl, minHeight: 56, borderRadius: 28, paddingHorizontal: 18, backgroundColor: 'rgba(0,62,29,0.62)', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: S.md, opacity: pressed ? 0.8 : 1 })}>
          <T field bold size="m" style={{ flex: 1 }}>Ordered before? Sign in with your number</T>
          <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
        </Pressable>
      )}
    </>
  )
}

import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, View, useWindowDimensions } from 'react-native'
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable'
import Animated, { FadeOutLeft, LinearTransition } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { BagArt, Disc } from '@/components/art'
import { FreeDelivery } from '@/components/free-delivery'
import { Icon } from '@/components/icon'
import { Change, rise } from '@/components/motion'
import { Photo, ProductRail, Stepper, openProduct } from '@/components/products'
import { say } from '@/components/toast'
import { Btn, Card, H, Old, ScreenStatusBar, Scroller, Skeleton, Sums, T, Title, tabular, useTabPad } from '@/components/ui'
import { freeDeliveryBase, shelfSubtotal, taka } from '@/lib/api'
import { newest } from '@/lib/catalog'
import { useDelivery } from '@/lib/shop'
import { useShop } from '@/lib/store'
import { C, M, R, S, TAB_BAR, TINT } from '@/lib/theme'
import { useLoad } from '@/lib/use-load'
import { useShelf } from '@/lib/use-shelf'

export default function Bag() {
  const { ready, cart, count, setQty, add } = useShop()
  const insets = useSafeAreaInsets()
  const pad = useTabPad()
  const delivery = useDelivery()
  const [busy, setBusy] = useState<string | null>(null)
  const [problem, setProblem] = useState('')
  const items: any[] = cart?.items || []
  const change = async (id: string, quantity: number) => {
    setBusy(id); setProblem('')
    try {
      await setQty(id, quantity)
      const gone = quantity === 0 && items.find((i) => i.id === id)
      // a set (bundle) cannot be put back piece by piece, so only a single product can
      if (gone && !gone.metadata?.kc_bundle_group) say({ text: 'Taken out of your bag', high: items.length > 1, undo: () => { add(gone.variant_id, gone.quantity).catch((e: any) => say({ text: e.message, bad: true })) } })
    } catch (e: any) { setProblem(e.message) } finally { setBusy(null) }
  }
  // something is still on its way into an empty bag: the lines are being fetched, it is not empty
  const coming = ready && !items.length && count > 0
  if (ready && !items.length && !coming) return <Empty />

  const now = shelfSubtotal(cart)
  const before = items.reduce((s, i) => s + Math.max(Number(i.compare_at_unit_price) || 0, Number(i.unit_price)) * Number(i.quantity), 0)
  const off = Number(cart?.discount_total) || 0
  const free = !!delivery?.free_over && freeDeliveryBase(cart) >= delivery.free_over
  const rows: [string, string][] = [['Products', taka(now)]]
  if (before > now) rows.push(['You save', taka(before - now)])
  if (off > 0) rows.push(['Discount', `−${taka(off)}`])
  rows.push(['Delivery', free ? 'Free' : 'Added at checkout'])

  return (
    <View style={{ flex: 1 }}>
      <ScreenStatusBar style="dark" />
      <Scroller contentContainerStyle={{ paddingTop: insets.top + S.lg, paddingHorizontal: M, paddingBottom: pad + 62 + S.md, gap: S.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' }}><Title>Your bag</Title><T semi dim style={{ paddingBottom: 6 }}>{count} item{count === 1 ? '' : 's'}</T></View>
        {!ready || coming ? [0, 1].map((i) => <Skeleton key={i} height={104} radius={R.lg} />) : (
          <>
            <FreeDelivery cart={cart} />
            <Card style={{ paddingVertical: S.xs, paddingHorizontal: 14 }}>
              {items.map((i, at) => {
                const title = i.product_title || i.title
                const was = Number(i.compare_at_unit_price) || 0
                return (
                  <Animated.View key={i.id} exiting={FadeOutLeft.duration(180)} layout={LinearTransition.duration(220)}>
                  {/* pulled to the left it shows Remove; the bin in the stepper does the same for whoever does not find that */}
                  <Swipeable enabled={!busy && !i.metadata?.kc_bundle_group} friction={1.6} rightThreshold={36} overshootRight={false} renderRightActions={() => (
                    <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${title}`} onPress={() => change(i.id, 0)} style={{ width: 92, marginVertical: S.md, marginLeft: S.md, borderRadius: R.md, backgroundColor: C.red, alignItems: 'center', justifyContent: 'center', gap: S.xs }}><Icon name="trash" size={20} color="#FFFFFF" /><T bold size="s" color="#FFFFFF">Remove</T></Pressable>
                  )}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.md, backgroundColor: C.card, borderBottomWidth: at === items.length - 1 ? 0 : 1, borderBottomColor: C.line, opacity: busy === i.id ? 0.55 : 1 }}>
                    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={() => openProduct(i.product_handle)}><Photo source={i.thumbnail} size={80} w={256} /></Pressable>
                    <View style={{ flex: 1, gap: S.xs }}>
                      <T semi numberOfLines={2} style={{ lineHeight: 20 }}>{title}</T>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: S.sm }}>
                        <View style={{ flexShrink: 1 }}><Change value={Number(i.unit_price * i.quantity)}><H size={24} color={C.ink} style={tabular}>{taka(i.unit_price * i.quantity)}</H></Change>{was > i.unit_price ? <Old>{taka(was * i.quantity)}</Old> : null}</View>
                        {/* bundle items are sold as a set: one button removes the whole set, as on the website */}
                        {i.metadata?.kc_bundle_group
                          ? <Pressable accessibilityRole="button" accessibilityLabel={`Remove bundle ${i.metadata.kc_bundle_title || ''}`} disabled={!!busy} onPress={() => change(i.id, 0)} style={{ minHeight: 44, justifyContent: 'center' }}><T bold size="s" color={C.link}>Remove bundle</T></Pressable>
                          : <Stepper value={i.quantity} onChange={(n) => change(i.id, n)} canRemove disabled={!!busy} label={title} />}
                      </View>
                    </View>
                  </View>
                  </Swipeable>
                  </Animated.View>
                )
              })}
            </Card>
            {!!problem && <T semi color={C.red}>{problem}</T>}
            <View style={{ paddingHorizontal: S.xs, paddingTop: S.sm }}><Sums rows={rows} total={['Total', taka(now - off)]} /></View>
          </>
        )}
      </Scroller>
      {/* in reach of the thumb, above the tab bar */}
      <View pointerEvents="box-none" style={{ position: 'absolute', left: M, right: M, bottom: Math.max(insets.bottom, 14) + TAB_BAR + S.md }}>
        {items.length > 0 && <Btn title="Checkout" sub="Pay when it arrives" kind="green" price={taka(now - off)} onPress={() => router.push('/checkout')} />}
      </View>
    </View>
  )
}

function Empty() {
  const { width } = useWindowDimensions()
  const top = useSafeAreaInsets().top
  const usual = (useShelf().data?.items || []).map((i) => i.product)
  const fresh = useLoad(newest, '', 'newest')
  return (
    <Scroller shade={TINT.mint.bg} contentContainerStyle={{ paddingBottom: useTabPad() }}>
      <ScreenStatusBar style="dark" />
      <View style={{ paddingTop: top + S.xl, paddingBottom: S.xl, backgroundColor: TINT.mint.bg, borderBottomLeftRadius: 40, borderBottomRightRadius: 40, overflow: 'hidden', alignItems: 'center', gap: S.lg }}>
        <Disc size={width * 1.15} color={TINT.mint.soft} style={{ left: -width * 0.075, top: 60 }} />
        <Animated.View entering={rise(0, 40)}><View style={{ transform: [{ rotate: '-5deg' }] }}><BagArt width={148} /></View></Animated.View>
        <H size={42} head style={{ textAlign: 'center' }}>Your bag is empty</H>
      </View>
      <View style={{ paddingHorizontal: M, paddingTop: S.lg, gap: S.lg }}>
        <T dim style={{ textAlign: 'center' }}>{usual.length ? 'Your usuals are one tap away.' : 'Add something you need and it will wait here for you.'}</T>
        <Btn title="Start shopping" onPress={() => router.navigate('/')} />
        {usual.length ? <ProductRail title="Buy again" products={usual} more="Your shelf" onMore={() => router.navigate('/shelf')} /> : <ProductRail title="New in" products={(fresh.data || []).slice(0, 10)} loading={fresh.loading} />}
      </View>
    </Scroller>
  )
}

import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Btn, Niche, Notice, Plank, ScreenStatusBar, Skeleton, Stepper, T, TopBar } from '@/components/ui'
import { freeDeliveryBase, getFreeDeliveryOver, shelfSubtotal, taka } from '@/lib/api'
import { useShop } from '@/lib/store'
import { C, M, R, S, TAB_BAR } from '@/lib/theme'

/** The bag: what is in it stands on a shelf at the top; each line below carries its quantity and price. */
export default function Bag() {
  const { ready, cart, count, setQty } = useShop()
  const bar = TAB_BAR + Math.max(useSafeAreaInsets().bottom - 13, 12)
  const [busy, setBusy] = useState<string | null>(null)
  const [problem, setProblem] = useState('')
  const items: any[] = cart?.items || []
  // the free-delivery amount from Shop settings: the bag says when it is reached, and how far it is when it is close
  const [freeOver, setFreeOver] = useState(0)
  useEffect(() => { getFreeDeliveryOver().then(setFreeOver) }, [])
  const base = freeDeliveryBase(cart)
  const free = freeOver > 0 && items.length > 0 && base >= freeOver

  const change = async (id: string, quantity: number) => {
    setBusy(id)
    setProblem('')
    try { await setQty(id, quantity) } catch (e: any) { setProblem(e.message) } finally { setBusy(null) }
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScreenStatusBar style="dark" />
      <TopBar title="Bag" />
      {!ready ? (
        <View style={{ padding: M, gap: S.md }}><Skeleton height={84} radius={R.lg} /><Skeleton height={84} radius={R.lg} /></View>
      ) : !items.length ? (
        <Notice icon="bag-handle-outline" title="Your bag is empty" body="Add something you need and it will wait here for you.">
          <Btn title="Go to the shop" onPress={() => router.navigate('/')} />
        </Notice>
      ) : (
        <>
          <ScrollView contentContainerStyle={{ paddingHorizontal: M, paddingBottom: S.xl }}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 10 }}>
              {items.slice(0, 4).map((i) => <Niche key={i.id} source={i.thumbnail} w={128} style={{ width: 64, height: 82 }} />)}
              <T bold dim style={{ marginLeft: 'auto', paddingBottom: S.sm }}>{count} item{count === 1 ? '' : 's'}</T>
            </View>
            <Plank page />
            {items.map((item) => (
              <View key={item.id} style={{ flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: 11, borderBottomWidth: 0.5, borderBottomColor: C.line, opacity: busy === item.id ? 0.5 : 1 }}>
                <Pressable accessibilityRole="button" style={{ flex: 1 }} onPress={() => item.product_handle && router.push({ pathname: '/product/[handle]', params: { handle: item.product_handle } })}>
                  <T bold numberOfLines={1}>{item.product_title || item.title}</T>
                  <T dim size="s" numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>{taka(item.unit_price)} each</T>
                </Pressable>
                {/* bundle items are sold as a set: one button removes the whole set, as on the website */}
                {item.metadata?.kc_bundle_group ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={`Remove bundle ${item.metadata.kc_bundle_title || ''}`} hitSlop={12} disabled={!!busy} onPress={() => change(item.id, 0)}>
                    <T bold size="m" color={C.greenText}>Remove bundle</T>
                  </Pressable>
                ) : (
                  <Stepper value={item.quantity} onChange={(n) => change(item.id, n)} canRemove disabled={!!busy} label={item.product_title || item.title} />
                )}
                <T heavy style={{ width: 74, textAlign: 'right', fontVariant: ['tabular-nums'] }}>{taka(item.unit_price * item.quantity)}</T>
              </View>
            ))}
            {!!problem && <T size="s" bold color={C.red} style={{ marginTop: S.md }}>{problem}</T>}
          </ScrollView>
          <View style={{ paddingHorizontal: M, paddingTop: S.md, paddingBottom: bar + S.lg, gap: S.md }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <View>
                <T bold>Pay on delivery</T>
                <T dim size="s" color={free ? C.greenText : undefined}>{free ? 'Delivery is free' : freeOver > 0 ? `Delivery added at checkout · free from ${taka(freeOver)}` : 'Delivery is added at checkout'}</T>
              </View>
              <T size="h" style={{ fontVariant: ['tabular-nums'] }}>{taka(shelfSubtotal(cart))}</T>
            </View>
            <Btn title="Checkout" kind="buy" style={{ minHeight: 56 }} onPress={() => router.push('/checkout')} />
          </View>
        </>
      )}
    </View>
  )
}

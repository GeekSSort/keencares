import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useState } from 'react'
import { FlatList, Pressable, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Block, Btn, Notice, Skeleton, T, TopBar } from '@/components/ui'
import { taka } from '@/lib/api'
import { useShop } from '@/lib/store'
import { BORDER, C, R, S, TAB_BAR } from '@/lib/theme'

export default function Bag() {
  const { ready, cart, count, setQty } = useShop()
  const bar = TAB_BAR + useSafeAreaInsets().bottom
  const [busy, setBusy] = useState<string | null>(null)
  const [problem, setProblem] = useState('')
  const items: any[] = cart?.items || []

  const change = async (id: string, quantity: number) => {
    setBusy(id)
    setProblem('')
    try { await setQty(id, quantity) } catch (e: any) { setProblem(e.message) } finally { setBusy(null) }
  }

  return (
    <View style={{ flex: 1 }}>
      <TopBar title="Your bag" />
      {!ready ? (
        <View style={{ padding: S.lg, gap: S.md }}><Skeleton height={104} radius={R.lg} /><Skeleton height={104} radius={R.lg} /></View>
      ) : !items.length ? (
        <Notice icon="bag-handle-outline" title="Your bag is empty" body="Add something you need and it will wait here for you.">
          <Btn title="Browse the shop" onPress={() => router.navigate('/')} />
        </Notice>
      ) : (
        <>
          <FlatList
            data={items}
            keyExtractor={(i) => i.id}
            contentContainerStyle={{ paddingHorizontal: S.lg, paddingTop: S.sm, paddingBottom: S.lg, gap: S.md }}
            ListFooterComponent={problem ? <T size="s" bold color={C.red}>{problem}</T> : null}
            renderItem={({ item }) => (
              <Block style={{ flexDirection: 'row', gap: S.md, padding: S.md, opacity: busy === item.id ? 0.5 : 1 }}>
                <Image source={item.thumbnail} contentFit="contain" style={{ width: 76, height: 76, borderRadius: R.md, backgroundColor: C.paper }} />
                <View style={{ flex: 1, gap: S.sm }}>
                  <T numberOfLines={2}>{item.product_title || item.title}</T>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <T size="t" bold style={{ fontVariant: ['tabular-nums'] }}>{taka(item.unit_price * item.quantity)}</T>
                    {/* bundle items are sold as a set: one button removes the whole set, as on the website */}
                    {item.metadata?.kc_bundle_group ? (
                      <Pressable accessibilityRole="button" accessibilityLabel={`Remove bundle ${item.metadata.kc_bundle_title || ''}`} hitSlop={12} disabled={!!busy} onPress={() => change(item.id, 0)}>
                        <T bold style={{ textDecorationLine: 'underline' }}>Remove bundle</T>
                      </Pressable>
                    ) : (
                      <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: BORDER, borderColor: C.ink, borderRadius: R.pill }}>
                        <Pressable accessibilityRole="button" accessibilityLabel={item.quantity > 1 ? 'Fewer' : 'Remove'} disabled={!!busy} onPress={() => change(item.id, item.quantity - 1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                          <Ionicons name={item.quantity > 1 ? 'remove' : 'trash-outline'} size={18} color={C.ink} />
                        </Pressable>
                        <T bold style={{ minWidth: 24, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{item.quantity}</T>
                        <Pressable accessibilityRole="button" accessibilityLabel="More" disabled={!!busy} onPress={() => change(item.id, item.quantity + 1)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
                          <Ionicons name="add" size={18} color={C.ink} />
                        </Pressable>
                      </View>
                    )}
                  </View>
                </View>
              </Block>
            )}
          />
          <View style={{ backgroundColor: C.bg, paddingHorizontal: S.lg, paddingTop: S.md, paddingBottom: bar + S.md, gap: S.md, borderTopWidth: BORDER, borderTopColor: C.ink }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <T dim>{count} item{count === 1 ? '' : 's'} · delivery at checkout</T>
              <T size="h" style={{ fontSize: 28, fontVariant: ['tabular-nums'] }}>{taka(cart.item_subtotal ?? cart.subtotal)}</T>
            </View>
            <Btn title="Checkout" icon="arrow-forward" onPress={() => router.push('/checkout')} />
          </View>
        </>
      )}
    </View>
  )
}

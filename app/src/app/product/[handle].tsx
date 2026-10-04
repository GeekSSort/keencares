import { Ionicons } from '@expo/vector-icons'
import { Image } from 'expo-image'
import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { Dimensions, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { Btn, Notice, Skeleton, Sticker, T, useLoad } from '@/components/ui'
import { inStock, listProducts, priceOf, taka } from '@/lib/api'
import { useShop } from '@/lib/store'
import { BORDER, C, R, S, TINTS } from '@/lib/theme'

const W = Dimensions.get('window').width

export default function ProductScreen() {
  const { handle } = useLocalSearchParams<{ handle: string }>()
  const bottom = useSafeAreaInsets().bottom
  const { add, count } = useShop()
  const { data, loading, error, reload } = useLoad(() => listProducts({ handle, limit: 1 }).then((r) => r.products[0]), String(handle))
  const [variantId, setVariantId] = useState<string>()
  const [qty, setQty] = useState(1)
  const [busy, setBusy] = useState<'bag' | 'buy' | null>(null)
  const [added, setAdded] = useState(false)
  const [problem, setProblem] = useState('')

  if (loading && !data) return <View style={{ padding: S.lg, gap: S.lg }}><Skeleton height={W - 32} radius={R.lg} /><Skeleton height={24} width="80%" /><Skeleton height={24} width="40%" /></View>
  if (error || !data) return <Notice icon="cloud-offline-outline" title="Could not load this product" body={error}><Btn title="Try again" kind="soft" onPress={reload} /></Notice>

  const p = data
  const variants = p.variants || []
  const v = variants.find((x) => x.id === variantId) || variants[0]
  const { now, was } = priceOf(v)
  const off = was > now ? Math.round(((was - now) / was) * 100) : 0
  const images = p.images?.length ? p.images.map((i) => i.url) : p.thumbnail ? [p.thumbnail] : []
  const m = p.metadata || {}
  const restricted = m.kc_restricted === true || m.kc_restricted === 'true'
  const highlights = String(m.kc_highlights || '').split('\n').map((s) => s.trim()).filter(Boolean)
  const available = inStock(v) && !restricted

  const buy = async (then: 'bag' | 'buy') => {
    if (!v) return
    setBusy(then)
    setProblem('')
    try {
      await add(v.id, qty)
      if (then === 'buy') router.push('/checkout')
      else setAdded(true)
    } catch (e: any) { setProblem(e.message) } finally { setBusy(null) }
  }

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: S.xxl }}>
        {/* photos sit on a pale well; the details rise over it as a white sheet, as on the website */}
        <View style={{ backgroundColor: TINTS[4] }}>
          <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}>
            {images.map((u) => <View key={u} style={{ mixBlendMode: 'multiply' }}><Image source={u} contentFit="contain" transition={150} style={{ width: W, height: W * 0.9 }} /></View>)}
          </ScrollView>
          {off > 0 && <View style={{ position: 'absolute', left: S.lg, top: S.lg }}><Sticker text={`−${off}%`} /></View>}
          <View style={{ height: R.lg }} />
        </View>
        <View style={{ marginTop: -R.lg, backgroundColor: C.bg, borderTopLeftRadius: R.lg, borderTopRightRadius: R.lg, padding: S.lg, paddingTop: S.xl, gap: S.xl }}>
          <View style={{ gap: S.md, alignItems: 'center' }}>
            <T size="t" bold style={{ textAlign: 'center' }}>{p.title}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
              <T size="h" style={{ fontVariant: ['tabular-nums'] }}>{taka(now)}</T>
              {was > now && <T dim style={{ textDecorationLine: 'line-through', fontVariant: ['tabular-nums'] }}>{taka(was)}</T>}
              {off > 0 && <Sticker text={`Save ${off}%`} tilt={false} />}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
              <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: inStock(v) ? C.green : C.red }} />
              <T bold>{inStock(v) ? 'In stock, ready to ship' : 'Out of stock'}</T>
            </View>
            <T dim style={{ textAlign: 'center' }}>Cash on delivery. Open the parcel before you pay.</T>
          </View>

          {variants.length > 1 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: S.sm }}>
              {variants.map((x) => {
                const on = x.id === v?.id
                return (
                  <Pressable key={x.id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => { setVariantId(x.id); setAdded(false) }}
                    style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: S.lg, borderRadius: R.pill, borderWidth: BORDER, borderColor: C.ink, backgroundColor: on ? C.lime : C.bg }}>
                    <T bold>{x.title}</T>
                  </Pressable>
                )
              })}
            </View>
          )}

          {available && (
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.paper, borderRadius: R.md, paddingLeft: S.lg, paddingRight: S.sm, paddingVertical: S.sm }}>
              <T>Quantity</T>
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.bg, borderRadius: R.pill }}>
                <Pressable accessibilityRole="button" accessibilityLabel="Fewer" disabled={qty <= 1} onPress={() => setQty((n) => n - 1)} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center', opacity: qty <= 1 ? 0.3 : 1 }}>
                  <Ionicons name="remove" size={20} color={C.ink} />
                </Pressable>
                <T bold style={{ minWidth: 24, textAlign: 'center', fontVariant: ['tabular-nums'] }}>{qty}</T>
                <Pressable accessibilityRole="button" accessibilityLabel="More" disabled={qty >= 20} onPress={() => setQty((n) => n + 1)} style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}>
                  <Ionicons name="add" size={20} color={C.ink} />
                </Pressable>
              </View>
            </View>
          )}

          {highlights.length > 0 && (
            <View style={{ gap: S.sm }}>
              {highlights.map((h) => (
                <View key={h} style={{ flexDirection: 'row', gap: S.sm }}>
                  <Ionicons name="checkmark-circle" size={22} color={C.green} />
                  <T style={{ flex: 1 }}>{h}</T>
                </View>
              ))}
            </View>
          )}
          {!!p.description && (
            <View style={{ gap: S.sm }}>
              <T size="h" style={{ fontSize: 28 }}>About this product</T>
              <T color={C.ink80}>{p.description}</T>
            </View>
          )}
        </View>
      </ScrollView>

      {/* buy bar in the thumb zone: price, Add to bag, Buy now */}
      <View style={{ backgroundColor: C.bg, paddingHorizontal: S.lg, paddingTop: S.md, paddingBottom: bottom + S.md, gap: S.sm, borderTopWidth: BORDER, borderTopColor: C.ink }}>
        {!!problem && <T size="s" bold color={C.red}>{problem}</T>}
        {restricted ? (
          <T dim>This item needs a prescription and cannot be ordered in the app. Please call us to order.</T>
        ) : added ? (
          <View style={{ flexDirection: 'row', gap: S.sm }}>
            <Btn title="Keep shopping" kind="soft" style={{ flex: 1, paddingHorizontal: S.md }} onPress={() => router.back()} />
            <Btn title={`View bag (${count})`} style={{ flex: 1, paddingHorizontal: S.md }} onPress={() => router.navigate('/bag')} />
          </View>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: S.sm }}>
            <View style={{ minWidth: 64 }}>
              <T size="t" bold style={{ fontVariant: ['tabular-nums'] }}>{taka(now * qty)}</T>
              {was > now && <T size="s" dim style={{ textDecorationLine: 'line-through', fontVariant: ['tabular-nums'] }}>{taka(was * qty)}</T>}
            </View>
            <Btn title={available ? 'Add to bag' : 'Out of stock'} kind="soft" disabled={!available} loading={busy === 'bag'} style={{ flex: 1, paddingHorizontal: S.md }} onPress={() => buy('bag')} />
            {available && <Btn title="Buy now" loading={busy === 'buy'} style={{ flex: 1, paddingHorizontal: S.md }} onPress={() => buy('buy')} />}
          </View>
        )}
      </View>
    </View>
  )
}

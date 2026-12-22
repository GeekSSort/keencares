import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { Ring } from '@/components/art'
import { Photo, oneTap, openProduct, useQuickAdd } from '@/components/products'
import { Btn, Card, H, T, tabular } from '@/components/ui'
import { priceOf, taka } from '@/lib/api'
import { LOW_DAYS, type ShelfItem } from '@/lib/shelf'
import { useShop } from '@/lib/store'
import { C, S } from '@/lib/theme'
import { useShelf } from '@/lib/use-shelf'

export const daysWords = (n: number) => (n === 0 ? 'It should be finished' : `About ${n} day${n === 1 ? '' : 's'} left`)
/** How much of the pack is left, 0 to 1. */
const partOf = (i: ShelfItem) => (i.daysLeft ?? 0) / Math.max(1, Number(i.product.metadata?.kc_refill_days) * i.quantity)

/** Buy again: one tap when there is nothing to choose, else its page. Already in the bag, it leads there. */
function Again({ item }: { item: ShelfItem }) {
  const { cart } = useShop()
  const { busy, go } = useQuickAdd(item.product)
  const v = item.product.variants?.[0]
  if ((cart?.items || []).some((i: any) => i.variant_id === v?.id)) return <Btn title="In your bag" kind="sage" icon="check" onPress={() => router.navigate('/bag')} />
  return <Btn title={busy ? 'Adding' : 'Buy again'} kind="lime" icon="arrow-counter-clockwise" price={oneTap(item.product) ? taka(priceOf(v).now) : 'See it'} loading={busy} onPress={go} />
}

/** One product on the shelf: when it was bought, and the days it has left as a ring. */
export function ShelfCard({ item, buy }: { item: ShelfItem; buy?: boolean }) {
  const { product: p, daysLeft, quantity } = item
  const low = daysLeft !== null && daysLeft <= LOW_DAYS
  return (
    <Card style={{ padding: 14, gap: 14 }}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${p.title}${daysLeft === null ? '' : `, ${daysWords(daysLeft)}`}`} onPress={() => openProduct(p.handle)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 14, opacity: pressed ? 0.7 : 1 })}>
        <Photo source={p.thumbnail} size={76} w={256} />
        <View style={{ flex: 1, gap: S.xs }}>
          <T semi numberOfLines={2} style={{ lineHeight: 20 }}>{p.title}</T>
          <T dim size="s">Bought {new Date(item.boughtAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}{quantity > 1 ? `, ${quantity} packs` : ''}</T>
        </View>
        {daysLeft !== null && (
          <View style={{ alignItems: 'center', gap: 2 }}>
            <Ring part={partOf(item)} color={low ? (daysLeft <= 7 ? '#D8432B' : C.amber) : C.green}><H size={daysLeft > 99 ? 20 : 24} color={C.ink} style={tabular}>{daysLeft}</H></Ring>
            <T dim size="xs">{daysLeft === 1 ? 'day' : 'days'} left</T>
          </View>
        )}
      </Pressable>
      {buy && <Again item={item} />}
    </Card>
  )
}

/** On Home, for a signed-in customer: the product that runs out next. Nothing running low, nothing drawn. */
export function RunningLow() {
  const item = useShelf().data?.items.find((i) => i.daysLeft !== null && i.daysLeft <= LOW_DAYS)
  if (!item) return null
  return (
    <View style={{ borderRadius: 28, backgroundColor: C.deep, padding: S.lg, gap: S.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <H size={26} color="#FFFFFF" head>Running low</H>
        <Pressable accessibilityRole="button" onPress={() => router.navigate('/shelf')} style={{ minHeight: 44, justifyContent: 'center' }}><T bold size="s" color={C.lime}>See your shelf</T></Pressable>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel={item.product.title} onPress={() => openProduct(item.product.handle)} style={{ flexDirection: 'row', alignItems: 'center', gap: S.md }}>
        <Photo source={item.product.thumbnail} size={76} w={256} />
        <View style={{ flex: 1, gap: S.sm }}>
          <T semi color="#FFFFFF" numberOfLines={2} style={{ lineHeight: 20 }}>{item.product.title}</T>
          <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.18)' }}><View style={{ height: 8, borderRadius: 4, width: `${Math.max(4, Math.min(100, Math.round(partOf(item) * 100)))}%`, backgroundColor: C.lime }} /></View>
          <T size="s" color={C.onDeep}>{daysWords(item.daysLeft!)}</T>
        </View>
      </Pressable>
      <Again item={item} />
    </View>
  )
}

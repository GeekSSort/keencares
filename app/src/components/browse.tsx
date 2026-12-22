import { router } from 'expo-router'
import { Pressable, View } from 'react-native'
import { Disc } from '@/components/art'
import { Icon } from '@/components/icon'
import { Cutout } from '@/components/products'
import { H, Round, T } from '@/components/ui'
import { INTIMATE, type Category } from '@/lib/api'
import { useShop } from '@/lib/store'
import { C, R, S, tintOf } from '@/lib/theme'

export const openCategory = (handle: string) => router.push({ pathname: '/category/[handle]', params: { handle } })

/** Looks like the search box and opens the search screen. */
export const SearchPill = () => (
  <Pressable testID="tab-search" accessibilityRole="search" accessibilityLabel="Search for a product or brand" onPress={() => router.push('/search')}
    style={({ pressed }) => ({ height: 54, borderRadius: 27, borderWidth: 1.5, borderColor: C.ink, backgroundColor: C.card, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, opacity: pressed ? 0.7 : 1 })}>
    <Icon name="magnifying-glass" size={20} />
    <T dim numberOfLines={1}>Search for a product or brand</T>
  </Pressable>
)
export const BagButton = ({ size = 44 }: { size?: number }) => {
  const { count } = useShop()
  return <Round icon="bag" label={count ? `Bag, ${count} item${count === 1 ? '' : 's'}` : 'Bag'} size={size} count={count} onPress={() => router.navigate('/bag')} />
}

/** What stands for a category: a picture of one of its products. Everyone sees these rows, so the intimate one gets a heart, never a photo. */
const Art = ({ c, w }: { c: Category; w: number }) => c.handle === INTIMATE
  ? <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name="heart" size={34} color="#8A3B62" /></View>
  : <Cutout source={c.image} w={w} style={{ flex: 1 }} fallback={<View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Icon name="leaf" size={30} color={C.green} /></View>} />

/** A small square with the name under it, four in a row on Home. */
export const CategoryTile = ({ c, i }: { c: Category; i: number }) => (
  <Pressable accessibilityRole="link" accessibilityLabel={c.name} onPress={() => openCategory(c.handle)} style={({ pressed }) => ({ width: '23%', gap: 6, opacity: pressed ? 0.7 : 1 })}>
    <View style={{ height: 76, borderRadius: R.lg, backgroundColor: tintOf(c.handle, i).bg, isolation: 'isolate', padding: 9 }}><Art c={c} w={256} /></View>
    <T semi size="xs" numberOfLines={2} style={{ textAlign: 'center', lineHeight: 16 }}>{c.name}</T>
  </Pressable>
)
/** A wide card with the name on its colour, two in a row on Categories. */
export const CategoryCard = ({ c, i }: { c: Category; i: number }) => {
  const tint = tintOf(c.handle, i)
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={c.name} onPress={() => openCategory(c.handle)}
      style={({ pressed }) => ({ width: '48.5%', height: 112, borderRadius: 24, backgroundColor: tint.bg, overflow: 'hidden', isolation: 'isolate', opacity: pressed ? 0.75 : 1 })}>
      <Disc size={118} color={tint.soft} style={{ right: -22, top: 8 }} />
      <View style={{ position: 'absolute', right: 8, top: 38, bottom: 8, width: 70 }}><Art c={c} w={256} /></View>
      <H size={21} numberOfLines={3} style={{ position: 'absolute', left: 14, top: 14, width: '62%' }}>{c.name}</H>
    </Pressable>
  )
}

/** A big soft card that leads to a category. */
export function Promo({ c, title, action, height = 176 }: { c?: Category; title: string; action: string; height?: number }) {
  if (!c) return null
  const tint = tintOf(c.handle)
  return (
    <Pressable accessibilityRole="link" accessibilityLabel={`${title}. ${action}`} onPress={() => openCategory(c.handle)}
      style={({ pressed }) => ({ height, borderRadius: 30, backgroundColor: tint.bg, overflow: 'hidden', isolation: 'isolate', padding: 20, justifyContent: 'center', gap: S.md, opacity: pressed ? 0.85 : 1 })}>
      <Disc size={height * 1.3} color={tint.soft} style={{ right: -46, top: -height * 0.12 }} />
      <Cutout source={c.image} w={384} style={{ position: 'absolute', right: 8, top: 14, bottom: 14, width: '42%' }} />
      <H size={36} style={{ width: '54%' }}>{title}</H>
      <View style={{ alignSelf: 'flex-start', height: 44, borderRadius: 22, backgroundColor: C.ink, paddingHorizontal: S.lg, flexDirection: 'row', alignItems: 'center', gap: S.sm }}><T bold color="#FFFFFF">{action}</T><Icon name="arrow-right" size={16} color={C.lime} /></View>
    </Pressable>
  )
}

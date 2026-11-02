import { Image } from 'expo-image'
import { Pressable, ScrollView, View } from 'react-native'
import { T, useLoad } from '@/components/ui'
import { openLink } from '@/components/posters'
import { listBanners, media, thumb } from '@/lib/api'
import { C, M, R, S } from '@/lib/theme'

/**
 * A group of square pictures from admin Banners for one slot (`deals`, `offers`, `concerns`), as one row that scrolls
 * sideways, so the Shop screen stays short. Shows nothing when the slot has none.
 */
export function Tiles({ slot, title }: { slot: 'deals' | 'offers' | 'concerns'; title: string }) {
  const { data } = useLoad(listBanners, '', 'posters')
  const all = (data || []).filter((b) => b.placement === slot)
  const tiles = slot === 'concerns' ? all : all.slice(0, 4)
  if (!tiles.length) return null
  const side = slot === 'concerns' ? 96 : 132
  // a visible label under each tile, so it is clear where it leads
  const tile = (b: (typeof tiles)[number]) => (
    <Pressable key={b.id} accessibilityRole={b.link ? 'link' : 'image'} accessibilityLabel={b.title} disabled={!b.link} onPress={() => openLink(b.link)}
      style={({ pressed }) => ({ width: side, gap: S.xs, opacity: pressed ? 0.85 : 1 })}>
      <View style={{ width: side, height: side, borderRadius: R.lg, overflow: 'hidden', backgroundColor: C.paper }}>
        <Image source={thumb(media(b.image_mobile || b.image), 384)} contentFit="cover" transition={150} style={{ width: '100%', height: '100%' }} />
      </View>
      <T size="s" bold numberOfLines={1}>{b.title}</T>
    </Pressable>
  )
  return (
    <View style={{ gap: S.sm }}>
      <T size="m" bold accessibilityRole="header">{title}</T>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: S.sm, paddingHorizontal: M }} style={{ marginHorizontal: -M }}>{tiles.map(tile)}</ScrollView>
    </View>
  )
}

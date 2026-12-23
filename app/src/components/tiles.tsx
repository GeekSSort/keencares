import { Image } from 'expo-image'
import { Pressable, View } from 'react-native'
import { openLink } from '@/components/posters'
import { Rail, Section, T } from '@/components/ui'
import { listBanners, media, thumb } from '@/lib/api'
import { C, R, S } from '@/lib/theme'
import { useLoad } from '@/lib/use-load'

/** A group of square pictures from admin Banners for one place (`deals`, `offers`, `concerns`), in a row that scrolls sideways. Shows nothing when the place has none. */
export function Tiles({ slot, title }: { slot: 'deals' | 'offers' | 'concerns'; title: string }) {
  const { data } = useLoad(listBanners, '', 'posters')
  const tiles = (data || []).filter((b) => b.placement === slot).slice(0, slot === 'concerns' ? 12 : 4)
  if (!tiles.length) return null
  const side = slot === 'concerns' ? 96 : 140
  return (
    <View style={{ gap: S.sm }}>
      <Section title={title} />
      <Rail>
        {tiles.map((b) => (
          <Pressable key={b.id} accessibilityRole={b.link ? 'link' : 'image'} accessibilityLabel={b.title} disabled={!b.link} onPress={() => openLink(b.link)} style={({ pressed }) => ({ width: side, gap: 6, opacity: pressed ? 0.8 : 1 })}>
            <View style={{ width: side, height: side, borderRadius: R.lg, overflow: 'hidden', backgroundColor: C.sage }}>
              <Image source={thumb(media(b.image_mobile || b.image), 384)} contentFit="cover" transition={150} style={{ width: '100%', height: '100%' }} />
            </View>
            <T size="s" semi numberOfLines={1}>{b.title}</T>
          </Pressable>
        ))}
      </Rail>
    </View>
  )
}

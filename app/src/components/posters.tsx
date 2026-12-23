import { Image } from 'expo-image'
import { router } from 'expo-router'
import { useState, type ReactElement } from 'react'
import { Linking, Pressable, ScrollView, View, useWindowDimensions } from 'react-native'
import Animated from 'react-native-reanimated'
import { SITE, listBanners, media, thumb } from '@/lib/api'
import { C, M, R, S } from '@/lib/theme'
import { useLoad } from '@/lib/use-load'

const GAP = S.sm

/** Where a link set in the admin goes: a product, a category, Winter and the whole shop open in the app, any other page in the browser. */
export function openLink(link: string | null) {
  if (!link) return
  let path = link
  if (/^https?:\/\//i.test(link)) {
    try {
      const u = new URL(link)
      if (!/(^|\.)keencares\.com$/.test(u.hostname)) return void Linking.openURL(link)
      path = u.pathname
    } catch { return }
  }
  path = ('/' + path.replace(/^\/+/, '')).replace(/^\/bd(?=\/|$)/, '')
  const product = path.match(/^\/products\/([^/?#]+)/)
  if (product) return router.push({ pathname: '/product/[handle]', params: { handle: decodeURIComponent(product[1]) } })
  const category = path.match(/^\/categories\/([^/?#]+)/)
  if (category) return router.push({ pathname: '/category/[handle]', params: { handle: decodeURIComponent(category[1]) } })
  const list = path.split(/[?#]/)[0].replace(/\/$/, '')
  if (list === '/winter') return router.push({ pathname: '/category/[handle]', params: { handle: 'winter' } })
  if (list === '' || list === '/store') return router.push({ pathname: '/category/[handle]', params: { handle: 'all' } })
  Linking.openURL(SITE + path)
}

/**
 * The pictures set up in the admin (Banners): the app's own place when it has any, else the website's big slider, else "under the big
 * slider". Swiped by hand, never by itself. `instead` is drawn when none is live. The frame takes the shape of the first picture.
 */
export function Posters({ instead = null }: { instead?: ReactElement | null }) {
  const { data } = useLoad(listBanners, '', 'posters')
  const at = (place: string) => (data || []).filter((b) => (b.placement || 'after_hero') === place)
  const banners = [at('app'), at('hero'), at('after_hero')].find((l) => l.length)?.slice(0, 5) ?? []
  const width = useWindowDimensions().width - 2 * M
  const [ratio, setRatio] = useState(8 / 3)
  const [index, setIndex] = useState(0)
  if (!banners.length) return data ? instead : null
  return (
    <View style={{ gap: S.md }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={width + GAP} snapToAlignment="start" contentContainerStyle={{ gap: GAP }} style={{ borderRadius: R.xl }}
        scrollEventThrottle={32} onScroll={(e) => setIndex(Math.max(0, Math.min(banners.length - 1, Math.round(e.nativeEvent.contentOffset.x / (width + GAP)))))}>
        {banners.map((b, i) => (
          <Pressable key={b.id} accessibilityRole={b.link ? 'link' : 'image'} accessibilityLabel={b.title} disabled={!b.link} onPress={() => openLink(b.link)}
            style={({ pressed }) => ({ width, aspectRatio: ratio, borderRadius: R.xl, overflow: 'hidden', backgroundColor: C.sage, opacity: pressed ? 0.85 : 1 })}>
            <Image source={thumb(media(b.image_mobile || b.image), 1080)} contentFit="cover" transition={150} style={{ width: '100%', height: '100%' }}
              onLoad={i === 0 ? (e) => { const r = e.source.width / e.source.height; if (r > 0) setRatio(Math.min(4, Math.max(1.25, r))) } : undefined} />
          </Pressable>
        ))}
      </ScrollView>
      <Dots n={banners.length} at={index} />
    </View>
  )
}

/** Which of several pictures is showing. */
export const Dots = ({ n, at }: { n: number; at: number }) => n < 2 ? null : (
  <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ flexDirection: 'row', gap: 6, justifyContent: 'center' }}>
    {Array.from({ length: n }, (_, i) => <Animated.View key={i} style={{ width: i === at ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: i === at ? C.ink : 'rgba(14,40,26,0.2)', transitionProperty: ['width', 'backgroundColor'], transitionDuration: 200 }} />)}
  </View>
)
